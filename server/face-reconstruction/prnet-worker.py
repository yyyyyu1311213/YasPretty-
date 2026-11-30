"""PRNet inference adapter; upstream code and weights stay under ignored .runtime."""
import argparse, base64, gc, hashlib, io, json, sys, time, warnings
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps
Image.MAX_IMAGE_PIXELS = 24000000
warnings.simplefilter('error', Image.DecompressionBombWarning)

def emit(value):
    sys.stdout.write(json.dumps(value, separators=(',', ':')) + '\n'); sys.stdout.flush()

def main():
    parser = argparse.ArgumentParser(); parser.add_argument('--models', required=True); parser.add_argument('--upstream', required=True); args = parser.parse_args()
    model_dir, upstream = Path(args.models), Path(args.upstream)
    manifest = json.loads((model_dir / 'manifest.json').read_text(encoding='utf-8'))
    for name, digest in manifest['sha256'].items():
        if hashlib.sha256((model_dir / name).read_bytes()).hexdigest() != digest: raise RuntimeError('PRNet model integrity mismatch')
    sys.path.insert(0, str(upstream))
    import os
    os.chdir(str(upstream))
    import cv2
    import dlib
    from api import PRN
    from utils.estimate_pose import estimate_pose
    prn = PRN(is_dlib=False, prefix=str(upstream))
    face_detector = dlib.get_frontal_face_detector()
    emit({'id':'ready','ok':True,'result':{'engine':'PRNET'}})
    for line in sys.stdin:
        request = {}
        try:
            request = json.loads(line); started = time.perf_counter()
            raw = base64.b64decode(request['image'], validate=True)
            if len(raw) > 8 * 1024 * 1024: raise ValueError('IMAGE_TOO_LARGE')
            with Image.open(io.BytesIO(raw)) as source:
                if source.format not in ('JPEG','PNG','WEBP'): raise ValueError('INVALID_IMAGE')
                if source.width * source.height > 24000000: raise ValueError('IMAGE_TOO_LARGE')
                if min(source.size) < 320: raise ValueError('LOW_RESOLUTION')
                rgb = np.asarray(ImageOps.exif_transpose(source).convert('RGB'))
            del raw
            image = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            detector_scale = min(1.0, 720 / max(rgb.shape[:2]))
            detector_image = gray if detector_scale == 1 else cv2.resize(gray, None, fx=detector_scale, fy=detector_scale, interpolation=cv2.INTER_AREA)
            detections, scores, _ = face_detector.run(detector_image, 0, 0)
            if len(detections) == 0: raise ValueError('NO_FACE')
            if len(detections) != 1: raise ValueError('MULTIPLE_FACES')
            rect = detections[0]
            scale_back = 1 / detector_scale
            box = np.asarray([rect.left(), rect.right(), rect.top(), rect.bottom()], dtype=np.float32) * scale_back
            pos = prn.process(rgb, box)
            if pos is None: raise ValueError('FACE_FAILED')
            vertices, landmarks = prn.get_vertices(pos), prn.get_landmarks(pos)
            triangles = prn.triangles.astype(np.int32)
            if len(landmarks) != 68 or triangles.min() < 0 or triangles.max() >= len(vertices): raise RuntimeError('Invalid PRNet topology')
            try:
                _, angles = estimate_pose(vertices); yaw = float(angles[0] * 180 / np.pi)
                if not np.isfinite(yaw): yaw = None
            except Exception: yaw = None
            issues = []
            if yaw is None: issues.append('姿态估计不可用，本次不自动分类')
            if gray.mean() < 45: issues.append('照片整体偏暗')
            if gray.mean() > 220: issues.append('照片整体偏亮')
            if cv2.Laplacian(gray, cv2.CV_64F).var() < 35: issues.append('照片可能模糊')
            emit({'id':request['id'],'ok':True,'result':{'engine':'PRNET','width':int(rgb.shape[1]),'height':int(rgb.shape[0]),
                'vertices':np.round(vertices,3).tolist(),'triangles':triangles.tolist(),'landmarks':np.round(landmarks,3).tolist(),
                'inferenceMs':round((time.perf_counter()-started)*1000,1),'detectionScore':0,'yaw':yaw,'qualityIssues':issues,'thirds':{'status':'unavailable'}}})
            del rgb, image, pos, vertices, landmarks, triangles; gc.collect()
        except ValueError as error:
            code = str(error) if str(error) in {'INVALID_IMAGE','IMAGE_TOO_LARGE','LOW_RESOLUTION','NO_FACE','MULTIPLE_FACES'} else 'FACE_FAILED'
            emit({'id':request.get('id',''),'ok':False,'code':code})
        except Exception:
            emit({'id':request.get('id',''),'ok':False,'code':'FACE_FAILED'})

if __name__ == '__main__':
    try: main()
    except Exception: emit({'id':'ready','ok':False,'code':'MODEL_UNAVAILABLE'})
