#!/usr/bin/env python3
"""Medição frame a frame de um vídeo (sem IA).

Lê TODOS os frames e mede, por frame: diferença para o anterior (cortes), movimento de câmera
(zoom, pan, rotação via fluxo óptico + transformação afim), movimento próprio dos elementos
(resíduo do fluxo), brilho e saturação. Depois agrupa em planos (entre cortes) e, numa segunda
passada, salva uma miniatura e a paleta de cores de cada plano.

Uso: measure.py video.mp4 saida.json pasta_miniaturas
Progresso: imprime "PROGRESS <frame> <total>" no stdout.
"""
import json
import math
import os
import sys

import cv2
import numpy as np

AREA_MIN = float(os.environ.get("AREA_MIN", "0.12"))
W = 320  # largura usada para medir (rápido e suficiente para movimento/cor)


def per_frame(path):
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    prev_gray = prev_hist = None
    recs = []
    i = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        h, w = frame.shape[:2]
        small = cv2.resize(frame, (W, max(2, int(h * W / w))), interpolation=cv2.INTER_AREA)
        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
        hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
        hist = cv2.calcHist([hsv], [0, 1, 2], None, [16, 8, 8], [0, 180, 0, 256, 0, 256])
        cv2.normalize(hist, hist)
        rec = {"b": float(hsv[..., 2].mean() / 255), "s": float(hsv[..., 1].mean() / 255),
               "d": 0.0, "z": 1.0, "x": 0.0, "y": 0.0, "r": 0.0, "m": 0.0, "px": 0.0}
        if prev_gray is not None:
            rec["d"] = float(cv2.compareHist(prev_hist, hist, cv2.HISTCMP_BHATTACHARYYA))
            rec["px"] = float(np.mean(cv2.absdiff(prev_gray, gray)) / 255)
            p0 = cv2.goodFeaturesToTrack(prev_gray, 300, 0.01, 6)
            if p0 is not None and len(p0) >= 10:
                p1, st, _ = cv2.calcOpticalFlowPyrLK(prev_gray, gray, p0, None, winSize=(21, 21), maxLevel=3)
                st = st.reshape(-1) == 1
                g0, g1 = p0.reshape(-1, 2)[st], p1.reshape(-1, 2)[st]
                if len(g0) >= 10:
                    M, inl = cv2.estimateAffinePartial2D(g0, g1, ransacReprojThreshold=1.5)
                    # se os pontos que "concordam" ocupam pouco do quadro, quem se mexe é um objeto, não a câmera
                    if M is not None and inl is not None:
                        pts = g0[inl.reshape(-1) == 1]
                        area = cv2.contourArea(cv2.convexHull(pts.astype(np.float32))) if len(pts) >= 3 else 0
                        if area < AREA_MIN * W * gray.shape[0]:
                            disp = np.linalg.norm(g1 - g0, axis=1)
                            rec["m"] = float(np.mean(disp) / W * 100)
                            M = None
                    if M is not None:
                        a, b = M[0, 0], M[1, 0]
                        rec["z"] = float(math.hypot(a, b))
                        rec["r"] = float(math.degrees(math.atan2(b, a)))
                        # deslocamento do CENTRO do quadro (um zoom no centro não vira pan falso)
                        c = np.array([W / 2, gray.shape[0] / 2])
                        dc = M[:, :2] @ c + M[:, 2] - c
                        rec["x"] = float(dc[0] / W)
                        rec["y"] = float(dc[1] / W)
                        pred = g0 @ M[:, :2].T + M[:, 2]
                        res = np.linalg.norm(g1 - pred, axis=1)
                        # movimento próprio dos elementos: média dos pontos que NÃO seguem a câmera
                        out = res[res > 1.5]
                        rec["m"] = float((out.mean() if len(out) else 0.0) / W * 100 * len(out) / max(1, len(res)))
        recs.append(rec)
        prev_gray, prev_hist = gray, hist
        i += 1
        if i % 300 == 0:
            print(f"PROGRESS {i} {total}", flush=True)
    cap.release()
    return fps, recs


def find_cuts(recs, fps):
    d = np.array([r["d"] for r in recs])
    px = np.array([r["px"] for r in recs])
    n = len(d)
    cuts = [0]
    min_len = max(2, int(fps * 0.08))
    win = max(5, int(fps))
    for i in range(1, n):
        lo, hi = max(1, i - win), min(n, i + win)
        local = np.median(d[lo:hi]) if hi > lo else 0
        hard = d[i] > 0.45 or (d[i] > 0.25 and d[i] > 3.5 * max(local, 0.02) and px[i] > 0.04)
        if hard and i - cuts[-1] >= min_len:
            cuts.append(i)
    # fades/dissolves: subida gradual sustentada da diferença
    return cuts


def easing(series):
    """Classifica a curva de velocidade de um movimento de câmera ao longo do plano."""
    s = np.abs(np.array(series))
    if len(s) < 6 or s.sum() < 1e-6:
        return "parado"
    k = max(1, len(s) // 3)
    a, m, z = s[:k].mean(), s[k:-k].mean() if len(s) > 2 * k else s.mean(), s[-k:].mean()
    if m > 1.4 * a and m > 1.4 * z:
        return "ease-in-out"
    if z < 0.55 * a:
        return "ease-out"
    if a < 0.55 * z:
        return "ease-in"
    return "linear"


def shots_from(recs, cuts, fps):
    shots = []
    bounds = cuts + [len(recs)]
    for n in range(len(cuts)):
        s, e = bounds[n], bounds[n + 1]
        seg = recs[s + 1:e] if e - s > 1 else recs[s:e]
        logz = [math.log(max(1e-3, r["z"])) for r in seg]
        xs = [r["x"] for r in seg]
        ys = [r["y"] for r in seg]
        zoom_total = math.exp(sum(logz)) if seg else 1.0
        pan_x, pan_y = sum(xs), sum(ys)
        rot = sum(r["r"] for r in seg)
        shake = float(np.std(xs) + np.std(ys)) if len(seg) > 2 else 0.0
        moves = []
        if abs(zoom_total - 1) >= 0.03:
            moves.append("zoom-in" if zoom_total > 1 else "zoom-out")
        if abs(pan_x) >= 0.05:
            moves.append("pan-esquerda" if pan_x > 0 else "pan-direita")
        if abs(pan_y) >= 0.05:
            moves.append("tilt-cima" if pan_y > 0 else "tilt-baixo")
        if abs(rot) >= 3:
            moves.append("rotacao")
        if shake > 0.01 * math.sqrt(max(1, len(seg))) and not moves:
            moves.append("tremida")
        main = logz if any(m.startswith("zoom") for m in moves) else (xs if abs(pan_x) >= abs(pan_y) else ys)
        # curva do movimento principal, reduzida a até 16 pontos (posição acumulada 0..1)
        acc = np.cumsum(np.abs(main)) if len(main) else np.array([0.0])
        curve = (acc / acc[-1]).tolist() if acc[-1] > 0 else []
        if len(curve) > 16:
            idx = np.linspace(0, len(curve) - 1, 16).round().astype(int)
            curve = [curve[j] for j in idx]
        motion = float(np.mean([r["m"] for r in seg])) if seg else 0.0
        shots.append({
            "n": n + 1,
            "start_frame": s,
            "end_frame": e - 1,
            "frames": e - s,
            "start_s": round(s / fps, 3),
            "dur_s": round((e - s) / fps, 3),
            "camera": {
                "movimentos": moves or ["parado"],
                "zoom_total": round(zoom_total, 4),
                "pan_x": round(pan_x, 4),
                "pan_y": round(pan_y, 4),
                "rotacao_graus": round(rot, 2),
                "tremida": round(shake, 4),
                "easing": easing(main) if moves and moves != ["tremida"] else "parado",
                "curva": [round(v, 3) for v in curve],
            },
            "movimento_elementos": round(motion, 3),
            "brilho": round(float(np.mean([r["b"] for r in recs[s:e]])), 3),
            "saturacao": round(float(np.mean([r["s"] for r in recs[s:e]])), 3),
            "transicao_entrada": "inicio" if n == 0 else ("corte-seco" if recs[s]["d"] > 0.45 else "corte-suave"),
        })
    return shots


def palette(img, k=5):
    px = cv2.resize(img, (64, 36), interpolation=cv2.INTER_AREA).reshape(-1, 3).astype(np.float32)
    k = min(k, len(px))
    _, labels, centers = cv2.kmeans(px, k, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0), 3,
                                    cv2.KMEANS_PP_CENTERS)
    counts = np.bincount(labels.reshape(-1), minlength=k)
    order = np.argsort(-counts)
    return [{"hex": "#%02x%02x%02x" % tuple(int(c) for c in centers[j][::-1]),
             "peso": round(float(counts[j] / counts.sum()), 3)} for j in order]


def thumbs_and_palettes(path, shots, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    want = {}
    for sh in shots:
        want[(sh["start_frame"] + sh["end_frame"]) // 2] = sh
    cap = cv2.VideoCapture(path)
    i = 0
    last = max(want) if want else -1
    while i <= last:
        ok = cap.grab()
        if not ok:
            break
        if i in want:
            ok, frame = cap.retrieve()
            if ok:
                sh = want[i]
                h, w = frame.shape[:2]
                tw = 480
                th = cv2.resize(frame, (tw, int(h * tw / w)), interpolation=cv2.INTER_AREA)
                name = f"{sh['n']:05d}.jpg"
                cv2.imwrite(os.path.join(out_dir, name), th, [cv2.IMWRITE_JPEG_QUALITY, 78])
                sh["thumb"] = name
                sh["paleta"] = palette(frame)
        i += 1
    cap.release()


def main():
    path, out, thumbs = sys.argv[1], sys.argv[2], sys.argv[3]
    fps, recs = per_frame(path)
    if not recs:
        raise SystemExit("vídeo sem frames legíveis")
    cuts = find_cuts(recs, fps)
    shots = shots_from(recs, cuts, fps)
    print("PROGRESS thumbs", flush=True)
    thumbs_and_palettes(path, shots, thumbs)
    h, w = None, None
    cap = cv2.VideoCapture(path)
    w, h = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    cap.release()
    with open(out, "w") as f:
        json.dump({"fps": fps, "frames": len(recs), "duration_s": round(len(recs) / fps, 3),
                   "width": w, "height": h, "shots": shots}, f)
    print(f"DONE {len(recs)} {len(shots)}", flush=True)


if __name__ == "__main__":
    main()
