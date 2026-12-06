import glob, math, collections, xml.etree.ElementTree as ET

for f in sorted(glob.glob('uc*.drawio')):
    r = ET.parse(f).getroot()
    cell = {c.get('id'): c for c in r.iter('mxCell')}
    ids = set(cell)
    loi_id = [(c.get('id'), k, c.get(k)) for c in r.iter('mxCell') if c.get('edge')
              for k in ('source', 'target') if c.get(k) and c.get(k) not in ids]

    lan = {}
    for lid in ('LA', 'LB'):
        g = cell[lid].find('mxGeometry')
        lan[lid] = (int(g.get('width')), int(g.get('height')))

    o = collections.defaultdict(list)
    tran, lot = [], []
    for c in r.iter('mxCell'):
        if not (c.get('vertex') and c.get('parent') in ('LA', 'LB')):
            continue
        g = c.find('mxGeometry')
        y, h, x, w = (int(float(g.get(k))) for k in ('y', 'height', 'x', 'width'))
        o[c.get('parent')].append((y, h, x, w, c.get('id')))
        lw, lh = lan[c.get('parent')]
        if x < 0 or y < 0 or x + w > lw or y + h > lh:
            lot.append(c.get('id'))
        v = c.get('value') or ''
        st = c.get('style', '')
        if not v or 'fontSize=' not in st:
            continue
        fs = int(st.split('fontSize=')[1].split(';')[0])
        thoi = st.startswith('rhombus')
        cpl = max(6, int(w * (0.5 if thoi else 1.0) / (fs * 0.52)))
        can = math.ceil(len(v) / cpl) * fs * 1.3 * (2.2 if thoi else 1.0)
        if can > h - 20:
            tran.append(c.get('id'))

    cham = [f'{v[i][4]}~{v[j][4]}' for v in o.values() for i in range(len(v))
            for j in range(i + 1, len(v))
            if v[i][0] < v[j][0] + v[j][1] and v[j][0] < v[i][0] + v[i][1]
            and v[i][2] < v[j][2] + v[j][3] and v[j][2] < v[i][2] + v[i][3]]

    ok = not (loi_id or cham or tran or lot)
    print(f"{f:32s} {'OK ' if ok else 'LOI'}  chong={len(cham)} tran={len(tran)} "
          f"lot_lan={len(lot)} mui_ten_hong={len(loi_id)}")
    for ten, ds in (('chong', cham), ('tran', tran), ('lot', lot)):
        if ds:
            print(f"     {ten}: {' '.join(map(str, ds[:6]))}")
