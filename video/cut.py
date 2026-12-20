"""Cuts an app recording: speeds up the waits, puts the app in its frame and adds the captions.
python cut.py take_dir overlays_dir captions.json out.mp4"""
import bisect, json, subprocess, sys
take, art, capfile, out = sys.argv[1:5]
FPS, HEAD, MID, TAIL = 60, .7, 1.1, .3  # a wait becomes: .7 s as it was, the middle squeezed into 1.1 s, the last .3 s as it was
rec, caps = json.load(open(f"{take}/rec.json")), json.load(open(capfile))
frames, marks = rec["frames"], rec["marks"]; times = [f[1] for f in frames]
at, end, pieces = marks[0]["t"], marks[-1]["t"], []
for a, b in zip(marks, marks[1:]):
    if a["name"] == "wait" and b["t"] - a["t"] > HEAD + MID + TAIL + .4:
        pieces += [(at, a["t"] + HEAD, a["t"] + HEAD - at, 0), (a["t"] + HEAD, b["t"] - TAIL, MID, 1)]; at = b["t"] - TAIL
pieces.append((at, end, end - at, 0))
edges = [0]
for p in pieces: edges.append(edges[-1] + p[2])
total = edges[-1]
def film(t):  # recording time -> film time
    for (a, b, l, _), e in zip(pieces, edges):
        if t <= b: return e + max(0, t - a) / (b - a) * l
    return total
def source(t):
    i = min(len(pieces) - 1, bisect.bisect_right(edges, t) - 1); a, b, l, _ = pieces[i]; return a + (t - edges[i]) / l * (b - a)
pick = [max(0, bisect.bisect_right(times, source(f / FPS)) - 1) for f in range(int(total * FPS))]
shows = [(film(m["t"]), list(caps).index(m["scene"])) for m in marks if m["name"] == "scene" and m["scene"] in caps]
spans = [(f"cap{i}.png", "1300:90:150:30", "150:30", s, (shows[k + 1][0] if k + 1 < len(shows) else total)) for k, (s, i) in enumerate(shows)]
spans += [("fast.png", "330:60:1440:50", "1440:50", e, e + p[2]) for e, p in zip(edges, pieces) if p[3]]
args, graph, last = [], ["[0:v]pad=1920:1080:160:150:0xf8f4fc[b0]", "[b0][1:v]overlay=0:0[v0]"], "v0"
for n, (png, crop, pos, s, e) in enumerate(spans):
    args += ["-loop", "1", "-framerate", "60", "-t", f"{e - s:.3f}", "-i", f"{art}/{png}"]
    graph += [f"[{n + 2}:v]crop={crop},format=rgba,fade=in:st=0:d=0.22:alpha=1,fade=out:st={e - s - .2:.3f}:d=0.2:alpha=1,setpts=PTS+{s:.3f}/TB[o{n}]", f"[{last}][o{n}]overlay={pos}:eof_action=pass[v{n + 1}]"]; last = f"v{n + 1}"
graph.append(f"[{last}]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709[v]")
ff = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "image2pipe", "-framerate", "60", "-c:v", "mjpeg", "-i", "-", "-i", f"{art}/frame.png", *args, "-filter_complex", ";".join(graph), "-map", "[v]", "-c:v", "libx264", "-crf", "17", "-preset", "fast", "-video_track_timescale", "15360", out], stdin=subprocess.PIPE)
seen = {}
for i in pick:
    if i not in seen: seen = {i: open(f"{take}/{frames[i][0]}", "rb").read()}
    ff.stdin.write(seen[i])
ff.stdin.close(); ff.wait()
json.dump({"total": total, "scenes": [[m.get("scene") or m["name"], round(film(m["t"]), 3)] for m in marks]}, open(out + ".json", "w"))
print(f"{total:.1f} s; scenes:", [(list(caps)[i], round(s, 1)) for s, i in shows])
