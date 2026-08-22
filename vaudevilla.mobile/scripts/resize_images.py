#!/usr/bin/env python3
"""Encolhe imagens dos assets do app Vaudevilla.

Regras por padrão (1o prefixo que casar vence):
  assets/img/cards/**  -> max 512px (cartas nunca passam de ~250px na tela)
  assets/game/**       -> max 1280px (fundos em tela cheia)
  assets/**            -> max 1280px (demais, ex.: vaud_intro_*.png)

Nunca sobe resolução e preserva nome/posição dos arquivos (paths de
require() continuam válidos). Extensões suportadas: .png .jpg .jpeg .webp

Uso:
  python3 scripts/resize_images.py                 # aplica
  python3 scripts/resize_images.py --dry-run       # só mostra o que mudaria
  python3 scripts/resize_images.py --max 1024      # sobrescreve limite p/ tudo
  python3 scripts/resize_images.py --quantize 256  # também quantiza PNG p/ paleta
  python3 scripts/resize_images.py --prune-unused  # apaga assets/img/img_cards(naousar) (não referenciado)
  python3 scripts/resize_images.py --verbose       # lista todos os arquivos escaneados
"""
import argparse
import io
import os
import sys
import shutil

from PIL import Image, UnidentifiedImageError

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

DEFAULT_LIMITS = [
    ("assets/img/cards/", 512),
    ("assets/game/", 1280),
    ("assets/", 1280),
]

# Não mexer em assets de marca (ícones do app).
IGNORE_PREFIXES = (
    "assets/icon", "assets/splash", "assets/favicon",
    "assets/android-icon-background",
    "assets/android-icon-foreground",
    "assets/android-icon-monochrome",
)

UNUSED_DIR = os.path.join("assets", "img", "img_cards(naousar)")

IMAGE_EXTS = (".png", ".jpg", ".jpeg", ".webp")


def limits(max_override):
    if max_override:
        return [(prefix, max_override) for prefix, _ in DEFAULT_LIMITS]
    return DEFAULT_LIMITS


def limit_for(rel, limit_list):
    for prefix, dim in limit_list:
        if rel.startswith(prefix):
            return dim
    return None


def image_dims(path):
    with Image.open(path) as im:
        return im.size


def shrink(path, maxdim, quantize, dry_run=False):
    """Redimensiona para maxdim. Em dry_run retorna bytes sem gravar em disco."""
    im = Image.open(path)
    im2 = im.convert("RGBA") if "A" in im.mode else im.convert("RGB")
    im2.thumbnail((maxdim, maxdim), Image.LANCZOS)
    if quantize and im2.mode == "RGBA":
        im2 = im2.quantize(colors=min(quantize, 256), method=Image.MEDIANCUT)
    if dry_run:
        buf = io.BytesIO()
        im2.save(buf, "PNG", optimize=True)
        return im2.size, buf.tell()
    im2.save(path, "PNG", optimize=True)
    return im2.size, os.path.getsize(path)


def scan_images():
    for dirpath, _dirs, files in os.walk(os.path.join(ROOT, "assets")):
        for f in sorted(files):
            if f.startswith(".") or not f.lower().endswith(IMAGE_EXTS):
                continue
            rel = os.path.relpath(os.path.join(dirpath, f), ROOT)
            if rel.startswith(IGNORE_PREFIXES):
                continue
            if rel.startswith(UNUSED_DIR):
                continue
            yield rel


def prune_unused(dry_run):
    target = os.path.join(ROOT, UNUSED_DIR)
    if not os.path.isdir(target):
        print(f"[prune] nada a fazer: {UNUSED_DIR} não existe")
        return
    total = sum(
        os.path.getsize(os.path.join(d, f))
        for d, _, fs in os.walk(target)
        for f in fs
    )
    print(f"[prune] {UNUSED_DIR}: {total/1e6:.1f} MB não referenciado em src/")
    if not dry_run:
        shutil.rmtree(target)
        print("[prune] removido")


def fmt(mb):
    return f"{mb/1e6:.2f} MB"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--max", type=int, default=0, help="limite único para tudo")
    ap.add_argument("--quantize", type=int, default=0, help="quantizar PNG p/ paleta N cores")
    ap.add_argument("--prune-unused", action="store_true", help="apagar img_cards(naousar)")
    ap.add_argument("--verbose", action="store_true")
    args = ap.parse_args()

    lim = limits(args.max)
    total_before = total_after = 0
    changed = 0

    for rel in scan_images():
        path = os.path.join(ROOT, rel)
        dim = limit_for(rel, lim)
        if dim is None:
            continue
        before = os.path.getsize(path)
        total_before += before
        try:
            w, h = image_dims(path)
        except (UnidentifiedImageError, OSError) as e:
            print(f"[skip ] {rel}: {e}")
            total_after += before
            continue

        if max(w, h) <= dim:
            total_after += before
            if args.verbose:
                print(f"[ok   ] {rel} (já <= {dim}px) {fmt(before)}")
            continue

        if args.dry_run:
            try:
                new_size, after = shrink(path, dim, args.quantize, dry_run=True)
            except (UnidentifiedImageError, OSError) as e:
                print(f"[skip ] {rel}: {e}")
                total_after += before
                continue
            print(f"[dry ] {rel} {w}x{h} -> {new_size}  {fmt(before)} -> {fmt(after)} "
                  f"({100*(1-after/before):.0f}%)")
            total_after += after
            changed += 1
            continue

        try:
            new_size, after = shrink(path, dim, args.quantize)
        except (UnidentifiedImageError, OSError) as e:
            print(f"[skip ] {rel}: {e}")
            total_after += before
            continue
        total_after += after
        changed += 1
        if after >= before:
            print(f"[same ] {rel}: {fmt(before)} -> {fmt(after)} (sem ganho)")
        else:
            print(f"[done ] {rel} {w}x{h} -> {new_size}  {fmt(before)} -> {fmt(after)} "
                  f"({100*(1-after/before):.0f}%)")

    if changed == 0:
        print("\nNenhuma imagem precisa de redimensionamento.")
    if total_before:
        savings = 100 * (1 - total_after / total_before) if total_before else 0
        print(f"\n{changed} arquivo(s) >= limite | total: {fmt(total_before)} -> {fmt(total_after)}"
              f" | economia {savings:.0f}%" + ("  (dry-run)" if args.dry_run else ""))

    if args.prune_unused:
        prune_unused(args.dry_run)

    return 0


if __name__ == "__main__":
    sys.exit(main())