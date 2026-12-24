"""Fine-tune a high-accuracy pretrained Vision Transformer / ConvNeXt / Swin
binary classifier (~86M-200M+ parameters) for Real vs AI-generated image
detection, then export to ONNX matching Nova AI Lens's backend contract:

  Input:  pixel_values  [batch, 3, 224, 224] float32 (ImageNet-normalized)
  Output: logits        [batch, 2]           float32 (index 0=real, 1=fake)

Recommended dataset layout (clean, verified images only — do NOT mix in
mislabeled scraped portraits):
  data/
    real/   # genuine camera photos (JPEG/PNG/WEBP)
    fake/   # verified AI-generated images (SDXL, Flux, Midjourney, StyleGAN, etc.)

Usage (Google Colab free T4 GPU or local CUDA GPU):
  pip install -r scripts/requirements-train.txt
  python scripts/train_image_detector.py \
      --data-dir data \
      --model google/vit-base-patch16-224-in21k \
      --epochs 8 \
      --batch-size 32 \
      --out backend/models/image_detector.onnx
"""

from __future__ import annotations

import argparse
import io
import json
import random
from pathlib import Path
from typing import List, Tuple

import numpy as np
import torch
import torch.nn as nn
from PIL import Image, ImageFilter
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import StratifiedShuffleSplit
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms
from transformers import AutoImageProcessor, AutoModelForImageClassification, get_cosine_schedule_with_warmup

ALLOWED_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
ID2LABEL = {0: "real", 1: "fake"}
LABEL2ID = {"real": 0, "fake": 1}


def set_seed(seed: int) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)


def collect_samples(data_dir: Path) -> Tuple[List[Path], List[int]]:
    paths: List[Path] = []
    labels: List[int] = []
    for label_name, label_id in LABEL2ID.items():
        folder = data_dir / label_name
        if not folder.is_dir():
            raise FileNotFoundError(f"Expected folder not found: {folder}")
        found = sorted(p for p in folder.rglob("*") if p.is_file() and p.suffix.lower() in ALLOWED_EXTS)
        paths.extend(found)
        labels.extend([label_id] * len(found))
    n_real = labels.count(0)
    n_fake = labels.count(1)
    if n_real < 20 or n_fake < 20:
        raise ValueError(f"Too few images (real={n_real}, fake={n_fake}). Provide at least 500+ per class for reliable accuracy.")
    print(f"Found {len(paths)} images (real={n_real}, fake={n_fake})")
    return paths, labels


class RandomJpegCompression:
    """Simulate WhatsApp / social-media JPEG recompression so the model does not
    overfit to lossless PNG artifacts."""

    def __init__(self, p: float = 0.5, quality_range: Tuple[int, int] = (45, 95)):
        self.p = p
        self.q_min, self.q_max = quality_range

    def __call__(self, img: Image.Image) -> Image.Image:
        if random.random() > self.p:
            return img
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=random.randint(self.q_min, self.q_max))
        buf.seek(0)
        return Image.open(buf).convert("RGB")


class RandomGaussianBlur:
    def __init__(self, p: float = 0.2):
        self.p = p

    def __call__(self, img: Image.Image) -> Image.Image:
        if random.random() > self.p:
            return img
        return img.filter(ImageFilter.GaussianBlur(radius=random.uniform(0.3, 1.4)))


class RealFakeDataset(Dataset):
    def __init__(self, paths: List[Path], labels: List[int], transform):
        self.paths = paths
        self.labels = labels
        self.transform = transform

    def __len__(self) -> int:
        return len(self.paths)

    def __getitem__(self, idx: int):
        path = self.paths[idx]
        with Image.open(path) as im:
            im = im.convert("RGB")
            x = self.transform(im)
        return x, self.labels[idx]


class OnnxWrapper(nn.Module):
    def __init__(self, model: nn.Module):
        super().__init__()
        self.model = model

    def forward(self, pixel_values: torch.Tensor) -> torch.Tensor:
        return self.model(pixel_values=pixel_values).logits


@torch.no_grad()
def evaluate(model: nn.Module, loader: DataLoader, device: torch.device, *, tta: bool = True, temperature: float = 1.0) -> dict:
    model.eval()
    all_probs: List[float] = []
    all_labels: List[int] = []
    all_logits: List[np.ndarray] = []
    for x, y in loader:
        x = x.to(device, non_blocking=True)
        logits = model(pixel_values=x).logits
        if tta:
            # Test-Time Augmentation: average logits with horizontal flip
            logits_flip = model(pixel_values=torch.flip(x, dims=[3])).logits
            logits = 0.5 * (logits + logits_flip)
        scaled = logits / max(temperature, 1e-3)
        probs = torch.softmax(scaled, dim=-1)[:, 1].cpu().numpy()
        all_probs.extend(probs.tolist())
        all_labels.extend(y.numpy().tolist())
        all_logits.append(logits.cpu().numpy())

    y_true = np.array(all_labels)
    y_prob = np.array(all_probs)
    y_pred = (y_prob >= 0.5).astype(int)

    real_mask = y_true == 0
    fake_mask = y_true == 1
    false_alarm_rate = float((y_pred[real_mask] == 1).mean()) if real_mask.any() else 0.0
    missed_fake_rate = float((y_pred[fake_mask] == 0).mean()) if fake_mask.any() else 0.0

    return {
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "f1": float(f1_score(y_true, y_pred, zero_division=0)),
        "precision": float(precision_score(y_true, y_pred, zero_division=0)),
        "recall": float(recall_score(y_true, y_pred, zero_division=0)),
        "roc_auc": float(roc_auc_score(y_true, y_prob)) if len(np.unique(y_true)) == 2 else 0.0,
        "false_alarm_rate": false_alarm_rate,
        "missed_fake_rate": missed_fake_rate,
        "_logits": np.concatenate(all_logits, axis=0),
        "_labels": y_true,
    }


def fit_temperature(val_logits: np.ndarray, val_labels: np.ndarray) -> float:
    """Fit a single scalar temperature T on validation logits to calibrate probabilities."""
    logits_t = torch.tensor(val_logits, dtype=torch.float32)
    labels_t = torch.tensor(val_labels, dtype=torch.long)
    log_temp = torch.zeros(1, requires_grad=True)
    opt = torch.optim.LBFGS([log_temp], lr=0.05, max_iter=50)
    criterion = nn.CrossEntropyLoss()

    def closure():
        opt.zero_grad()
        temp = torch.exp(log_temp).clamp(0.1, 10.0)
        loss = criterion(logits_t / temp, labels_t)
        loss.backward()
        return loss

    opt.step(closure)
    return float(torch.exp(log_temp).clamp(0.1, 10.0).item())


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", type=Path, required=True, help="Folder containing real/ and fake/ subfolders")
    parser.add_argument("--model", type=str, default="google/vit-base-patch16-224-in21k", help="HF backbone ID (~86M+ params)")
    parser.add_argument("--epochs", type=int, default=8)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--lr", type=float, default=3e-5)
    parser.add_argument("--weight-decay", type=float, default=0.05)
    parser.add_argument("--label-smoothing", type=float, default=0.05)
    parser.add_argument("--patience", type=int, default=3)
    parser.add_argument("--num-workers", type=int, default=2)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--out", type=Path, default=Path("backend/models/image_detector.onnx"))
    parser.add_argument("--metrics-out", type=Path, default=Path("backend/models/image_detector_metrics.json"))
    args = parser.parse_args()

    set_seed(args.seed)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Using device: {device}")
    if device.type == "cpu":
        print("WARNING: Training an 86M+ param vision model on CPU will be slow. Recommended: Google Colab / Kaggle T4 GPU.")

    paths, labels = collect_samples(args.data_dir)
    paths_arr = np.array(paths, dtype=object)
    labels_arr = np.array(labels)

    # 80% train / 10% val / 10% held-out test
    splitter1 = StratifiedShuffleSplit(n_splits=1, test_size=0.2, random_state=args.seed)
    train_idx, temp_idx = next(splitter1.split(paths_arr, labels_arr))
    splitter2 = StratifiedShuffleSplit(n_splits=1, test_size=0.5, random_state=args.seed)
    val_rel, test_rel = next(splitter2.split(paths_arr[temp_idx], labels_arr[temp_idx]))
    val_idx, test_idx = temp_idx[val_rel], temp_idx[test_rel]

    processor = AutoImageProcessor.from_pretrained(args.model)
    mean = processor.image_mean if hasattr(processor, "image_mean") else [0.485, 0.456, 0.406]
    std = processor.image_std if hasattr(processor, "image_std") else [0.229, 0.224, 0.225]
    img_size = 224

    train_tf = transforms.Compose(
        [
            transforms.RandomResizedCrop(img_size, scale=(0.75, 1.0)),
            transforms.RandomHorizontalFlip(p=0.5),
            RandomJpegCompression(p=0.5, quality_range=(45, 95)),
            RandomGaussianBlur(p=0.2),
            transforms.ColorJitter(brightness=0.15, contrast=0.15, saturation=0.15),
            transforms.ToTensor(),
            transforms.Normalize(mean=mean, std=std),
        ]
    )
    eval_tf = transforms.Compose(
        [
            transforms.Resize((img_size, img_size)),
            transforms.ToTensor(),
            transforms.Normalize(mean=mean, std=std),
        ]
    )

    train_loader = DataLoader(
        RealFakeDataset(paths_arr[train_idx].tolist(), labels_arr[train_idx].tolist(), train_tf),
        batch_size=args.batch_size,
        shuffle=True,
        num_workers=args.num_workers,
        pin_memory=(device.type == "cuda"),
    )
    val_loader = DataLoader(
        RealFakeDataset(paths_arr[val_idx].tolist(), labels_arr[val_idx].tolist(), eval_tf),
        batch_size=args.batch_size,
        shuffle=False,
        num_workers=args.num_workers,
        pin_memory=(device.type == "cuda"),
    )
    test_loader = DataLoader(
        RealFakeDataset(paths_arr[test_idx].tolist(), labels_arr[test_idx].tolist(), eval_tf),
        batch_size=args.batch_size,
        shuffle=False,
        num_workers=args.num_workers,
        pin_memory=(device.type == "cuda"),
    )

    model = AutoModelForImageClassification.from_pretrained(
        args.model,
        num_labels=2,
        id2label=ID2LABEL,
        label2id=LABEL2ID,
        ignore_mismatched_sizes=True,
    ).to(device)

    total_params = sum(p.numel() for p in model.parameters())
    print(f"Loaded {args.model} ({total_params / 1e6:.1f}M parameters)")

    # Class-balanced cross-entropy with label smoothing
    n_real = int((labels_arr[train_idx] == 0).sum())
    n_fake = int((labels_arr[train_idx] == 1).sum())
    weights = torch.tensor([len(train_idx) / (2 * max(1, n_real)), len(train_idx) / (2 * max(1, n_fake))], dtype=torch.float32, device=device)
    criterion = nn.CrossEntropyLoss(weight=weights, label_smoothing=args.label_smoothing)

    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=args.weight_decay)
    total_steps = args.epochs * len(train_loader)
    scheduler = get_cosine_schedule_with_warmup(optimizer, num_warmup_steps=int(0.1 * total_steps), num_training_steps=total_steps)
    scaler = torch.amp.GradScaler("cuda", enabled=(device.type == "cuda"))

    best_auc = -1.0
    best_state = None
    no_improve = 0

    for epoch in range(1, args.epochs + 1):
        model.train()
        running_loss = 0.0
        for x, y in train_loader:
            x = x.to(device, non_blocking=True)
            y = y.to(device, non_blocking=True)
            optimizer.zero_grad(set_to_none=True)
            with torch.amp.autocast("cuda", enabled=(device.type == "cuda")):
                logits = model(pixel_values=x).logits
                loss = criterion(logits, y)
            scaler.scale(loss).backward()
            scaler.unscale_(optimizer)
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            scaler.step(optimizer)
            scaler.update()
            scheduler.step()
            running_loss += float(loss.item())

        val_metrics = evaluate(model, val_loader, device)
        avg_loss = running_loss / max(1, len(train_loader))
        print(
            f"Epoch {epoch}/{args.epochs} | loss={avg_loss:.4f} | "
            f"val_acc={val_metrics['accuracy']:.4f} val_auc={val_metrics['roc_auc']:.4f} "
            f"FA={val_metrics['false_alarm_rate']:.3f} MF={val_metrics['missed_fake_rate']:.3f}"
        )

        if val_metrics["roc_auc"] > best_auc:
            best_auc = val_metrics["roc_auc"]
            best_state = {k: v.cpu() for k, v in model.state_dict().items()}
            no_improve = 0
        else:
            no_improve += 1
            if no_improve >= args.patience:
                print(f"Early stopping at epoch {epoch} (no val AUC improvement for {args.patience} epochs).")
                break

    if best_state is not None:
        model.load_state_dict(best_state)
    val_final = evaluate(model, val_loader, device, tta=True)
    temp = fit_temperature(val_final["_logits"], val_final["_labels"])
    test_raw = evaluate(model, test_loader, device, tta=True, temperature=temp)
    test_metrics = {k: v for k, v in test_raw.items() if not k.startswith("_")}
    test_metrics["temperature"] = round(temp, 4)
    print(f"\nCalibrated temperature T={temp:.4f}")
    print(f"Held-out TEST metrics (TTA): {json.dumps(test_metrics, indent=2)}")

    # Export to ONNX matching Nova AI Lens contract (index 0=real, 1=fake)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    wrapper = OnnxWrapper(model).cpu().eval()
    dummy = torch.randn(1, 3, img_size, img_size)
    torch.onnx.export(
        wrapper,
        dummy,
        str(args.out),
        input_names=["pixel_values"],
        output_names=["logits"],
        dynamic_axes={"pixel_values": {0: "batch_size"}, "logits": {0: "batch_size"}},
        opset_version=17,
    )
    print(f"Exported ONNX model to: {args.out}")

    args.metrics_out.parent.mkdir(parents=True, exist_ok=True)
    args.metrics_out.write_text(
        json.dumps(
            {
                "backbone": args.model,
                "parameters": int(total_params),
                "id2label": ID2LABEL,
                "normalization": {"mean": mean, "std": std, "size": img_size},
                "test_metrics": test_metrics,
                "train_count": int(len(train_idx)),
                "val_count": int(len(val_idx)),
                "test_count": int(len(test_idx)),
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Saved metrics to: {args.metrics_out}")


if __name__ == "__main__":
    main()
