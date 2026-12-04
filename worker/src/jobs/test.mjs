// Job "test": vídeo de 10s com FFmpeg (etapa 1, continua útil pra checar a VM).
import { readFile, writeFile, rm } from "node:fs/promises";
import { env, r2Put } from "../lib/core.mjs";
import { run } from "../lib/run.mjs";

const FONT = env.FONT_FILE || "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";

export async function testJob(job, { setStatus }) {
  const out = `/tmp/${job.id}.mp4`;
  const txt = `/tmp/${job.id}.txt`;
  const stamp = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  await writeFile(txt, `Gerado na VM\n${stamp}`);
  const vf = [
    `drawtext=fontfile=${FONT}:text='TESTE OK':fontcolor=white:fontsize=110:x=(w-text_w)/2:y=h*0.30`,
    `drawtext=fontfile=${FONT}:textfile=${txt}:fontcolor=0xd4d4d4:fontsize=54:line_spacing=18:x=(w-text_w)/2:y=h*0.45`,
    `drawtext=fontfile=${FONT}:text='%{eif\\:10-t\\:d}':fontcolor=0x84CC16:fontsize=220:x=(w-text_w)/2:y=h*0.62`,
  ].join(",");
  await run("ffmpeg", [
    "-y",
    "-f", "lavfi", "-i", "color=c=0x111111:s=1080x1920:d=10:r=30",
    "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
    "-vf", vf,
    "-t", "10",
    "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-shortest", "-movflags", "+faststart",
    out,
  ]);
  await rm(txt, { force: true });
  await setStatus("uploading");
  const key = `jobs/${job.id}.mp4`;
  await r2Put(key, await readFile(out), "video/mp4");
  await rm(out, { force: true });
  return { output_key: key };
}
