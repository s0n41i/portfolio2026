"""Pack a flower clip into one file of still frames, which phones can draw without playing video.
usage: python3 scripts/pack-flower.py clip.webm img/flower-1.bin [fps=16] [height=480] [quality=45]
Layout: uint32 header length, JSON header {type,w,h,fps,sizes}, then the WebP frames back to back."""
import sys, json, struct, subprocess, tempfile, pathlib
src, out, *o = sys.argv[1:]
fps, height, q = (o + ['16', '480', '45'][len(o):])[:3]
with tempfile.TemporaryDirectory() as d:
    subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-an', '-vf', f'fps={fps},scale=-2:{height}', '-c:v', 'libwebp',
                    '-quality', q, '-compression_level', '6', f'{d}/%05d.webp'], check=True)
    f = [p.read_bytes() for p in sorted(pathlib.Path(d).glob('*.webp'))]
    w, h = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f'{d}/00001.webp'], text=True).strip().split(',')[:2]
head = json.dumps(dict(type='image/webp', w=int(w), h=int(h), fps=float(fps), sizes=[len(x) for x in f])).encode()
pathlib.Path(out).write_bytes(struct.pack('<I', len(head)) + head + b''.join(f))
print(len(f), 'frames', w + 'x' + h, round(pathlib.Path(out).stat().st_size / 1e6, 2), 'MB')
