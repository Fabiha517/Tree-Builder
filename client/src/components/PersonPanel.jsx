import { useEffect, useRef, useState } from 'react';
import Button from './Button.jsx';
import Icon from './Icon.jsx';
import CroppedPhoto from './CroppedPhoto.jsx';
import PhotoCropModal from './PhotoCropModal.jsx';
import { parents, mates, nm, years, coParentCandidates, connectionsOf } from '../lib/treeOps.js';
import { avatarClass } from '../lib/avatar.js';
import { preparePhoto, validatePhotoFile } from '../lib/photoUpload.js';
import * as api from '../api.js';
import STR from '../strings.js';

const ICONS = { parents: 'parent', pa: 'heart', ch: 'child', si: 'users', dc: 'unlink', rm: 'trash' };
const iconFor = (a) => (a.startsWith('link:') ? 'link' : a.startsWith('ch:') ? 'child' : ICONS[a] || 'plus');
const TABS = [
  ['personal', 'user', STR.tabPersonal],
  ['bio', 'book', STR.tabBio],
  ['image', 'image', STR.tabImage],
];

function RelBtn({ a, label, hl, onAction }) {
  return (
    <button type="button" className={'relbtn' + (hl ? ' hl' : '')} onClick={() => onAction(a)}>
      <span className="ico"><Icon name={iconFor(a)} size={16} /></span>
      <span>{label}</span>
    </button>
  );
}

// Collapsible left-side person panel with sliding Personal, Biography, and Image tabs.
export default function PersonPanel({
  tree, selectedId, isGuest, open, tab, focusNameKey,
  onToggle, onTab, onAction, onSaveDetails, onSaveBio, onSavePhoto, onSaveCrop, onAuth,
}) {
  const x = selectedId ? tree.people[selectedId] : null;
  const [draft, setDraft] = useState(() => (
    x ? { n: x.ph ? '' : (x.n || ''), b: x.b || '', d: x.d || '' } : { n: '', b: '', d: '' }
  ));
  const [bioDraft, setBioDraft] = useState(() => (x ? (x.bio || '') : ''));
  const [formErr, setFormErr] = useState('');
  const [imgErr, setImgErr] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoErr, setPhotoErr] = useState('');
  const [cropState, setCropState] = useState(null);
  const nameRef = useRef(null);
  const fileRef = useRef(null);

  const closeCrop = () => {
    setCropState((prev) => {
      if (prev?.revokeUrl) URL.revokeObjectURL(prev.revokeUrl);
      return null;
    });
  };

  useEffect(() => () => { closeCrop(); }, []);

  useEffect(() => {
    if (!x) return;
    setDraft({ n: x.ph ? '' : (x.n || ''), b: x.b || '', d: x.d || '' });
    setBioDraft(x.bio || '');
    setFormErr('');
    setPhotoErr('');
    setImgErr(false);
  }, [selectedId, x?.n, x?.b, x?.d, x?.ph, x?.bio, x?.photo]);

  useEffect(() => {
    if (open && x && tab === 'personal' && focusNameKey > 0) {
      nameRef.current?.focus();
    }
  }, [focusNameKey, open, tab, x]);

  const tabIndex = Math.max(0, TABS.findIndex(([k]) => k === tab));

  const submitDetails = (e) => {
    e.preventDefault();
    if (!draft.n.trim()) {
      setFormErr(STR.needName);
      nameRef.current?.focus();
      return;
    }
    setFormErr('');
    onSaveDetails({ n: draft.n.trim(), b: draft.b.trim(), d: draft.d.trim() });
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoErr('');
    try {
      validatePhotoFile(file);
      const url = URL.createObjectURL(file);
      setCropState((prev) => {
        if (prev?.revokeUrl) URL.revokeObjectURL(prev.revokeUrl);
        return { mode: 'new', file, src: url, revokeUrl: url, crop: null };
      });
    } catch (err) {
      setPhotoErr(err.message || STR.photoErr);
    }
  };

  const handleCropSave = async (crop) => {
    if (!cropState) return;
    if (cropState.mode === 'recrop') {
      onSaveCrop(crop);
      closeCrop();
      return;
    }
    setPhotoErr('');
    setPhotoBusy(true);
    try {
      const blob = await preparePhoto(cropState.file);
      const { url } = await api.uploadPhoto(blob);
      onSavePhoto(url, crop);
      closeCrop();
    } catch (err) {
      setPhotoErr(err.message || STR.photoErr);
    } finally {
      setPhotoBusy(false);
    }
  };

  let add = [];
  let hasConnections = false;
  if (x && !x.ph) {
    const ps = parents(tree, selectedId).map((a) => tree.people[a]).filter(Boolean);
    coParentCandidates(tree, selectedId).forEach((id) =>
      add.push(['link:' + id, STR.linkParent(nm(tree.people[id], tree) || STR.noname), true]));
    if (ps.length < 2) add.push(['parents', STR.aParents]);
    add.push(['si', STR.aSi]);
    add.push(['pa', STR.aPa]);

    const partners = mates(tree, selectedId).filter((m) => tree.people[m] && !tree.people[m].ph);
    if (partners.length) {
      partners.forEach((m) => add.push(['ch:' + m, STR.aChWith(nm(tree.people[m], tree) || STR.noname)]));
      add.push(['ch:', STR.aChElse]);
    } else {
      add.push(['ch', STR.aCh]);
    }
    hasConnections = connectionsOf(tree, selectedId).length > 0;
  }

  const name = x ? (nm(x, tree) || STR.noname) : '';
  const initial = Array.from(name.trim())[0] || '?';
  const showPhoto = Boolean(x && !x.ph && !isGuest && x.photo && !imgErr);
  const baseN = x ? (x.ph ? '' : (x.n || '')) : '';
  const detailsDirty = Boolean(
    x && (draft.n.trim() !== baseN || draft.b.trim() !== (x.b || '') || draft.d.trim() !== (x.d || ''))
  );
  const bioDirty = Boolean(x && bioDraft.trim() !== (x.bio || ''));

  return (
    <aside className={'sidepanel' + (open ? ' open' : ' closed')} aria-label={STR.tabPersonal}>
      <div className="sp-inner">
        <div className="sp-top">
          {x ? (
            <div className="sp-who">
              <span className={'av ' + (x.ph ? 'ph' : avatarClass(x.id))}>
                {showPhoto
                  ? <CroppedPhoto className="cimg" src={x.photo} crop={x.photoCrop} onError={() => setImgErr(true)} />
                  : initial}
              </span>
              <div className="sp-wt">
                <h3>{name}</h3>
                <p>{x.ph ? STR.phHint : (years(x) || (Object.keys(tree.people).length === 1 ? STR.first : ''))}</p>
              </div>
            </div>
          ) : (
            <div className="sp-who">
              <span className="av"><Icon name="user" size={18} /></span>
              <div className="sp-wt">
                <h3>{STR.panelIdleT}</h3>
              </div>
            </div>
          )}
          <Button variant="ghost" icon="chevLeft" className="sp-col" title={STR.collapsePanel}
                  aria-label={STR.collapsePanel} onClick={onToggle} />
        </div>

        {!x ? (
          <div className="sp-body sp-idle">
            <p>{STR.panelIdleD}</p>
          </div>
        ) : (
          <>
            <div className="ptabs" role="tablist" style={{ '--tab-i': tabIndex }}>
              <span className="ptab-pill" aria-hidden="true" />
              {TABS.map(([k, ic, label]) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k}
                        className={'ptab' + (tab === k ? ' on' : '')} onClick={() => onTab(k)}>
                  <Icon name={ic} size={14} />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="sp-body">
              {tab === 'personal' && (
                <div className="ptab-pane" key="personal">
                  <form className="pform" onSubmit={submitDetails}>
                    <div>
                      <label htmlFor="sp-name">{STR.name}</label>
                      <input id="sp-name" ref={nameRef} value={draft.n} placeholder={STR.namePh}
                             onChange={(e) => { setDraft({ ...draft, n: e.target.value }); setFormErr(''); }} />
                    </div>
                    <div className="pform-yrs">
                      <div>
                        <label htmlFor="sp-born">{STR.born}</label>
                        <input id="sp-born" value={draft.b} inputMode="numeric" maxLength={4}
                               onChange={(e) => setDraft({ ...draft, b: e.target.value })} />
                      </div>
                      <div>
                        <label htmlFor="sp-died">{STR.died}</label>
                        <input id="sp-died" value={draft.d} inputMode="numeric" maxLength={4}
                               onChange={(e) => setDraft({ ...draft, d: e.target.value })} />
                      </div>
                    </div>
                    {formErr && <p className="err">{formErr}</p>}
                    <Button type="submit" className="sp-save" disabled={!detailsDirty && !x.ph}>
                      {x.ph ? STR.save : STR.saveDetails}
                    </Button>
                  </form>

                  {!x.ph && (
                    <>
                      <div className="sp-sec">
                        <div className="sp-label">{STR.relGroup}</div>
                        <div className="rel-list">
                          {add.map(([a, label, hl]) => (
                            <RelBtn key={a} a={a} label={label} hl={hl} onAction={onAction} />
                          ))}
                        </div>
                      </div>

                      <div className="sp-sec danger-zone">
                        <div className="sp-label">{STR.dangerGroup}</div>
                        <div className="danger-acts">
                          {hasConnections && (
                            <Button variant="secondary" icon="unlink" onClick={() => onAction('dc')}>
                              {STR.aDisconnect}
                            </Button>
                          )}
                          <Button variant="danger" icon="trash" onClick={() => onAction('rm')}>
                            {STR.del}
                          </Button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {tab === 'bio' && (
                <div className="ptab-pane" key="bio">
                  {isGuest ? (
                    <div className="guest-card">
                      <span className="gico"><Icon name="book" size={20} /></span>
                      <h4>{STR.guestBioT}</h4>
                      <p>{STR.guestBioD}</p>
                      <Button variant="secondary" icon="lock" onClick={() => onAuth('register')}>
                        {STR.signInPrompt}
                      </Button>
                    </div>
                  ) : (
                    <form className="pform" onSubmit={(e) => { e.preventDefault(); onSaveBio(bioDraft.trim()); }}>
                      <div>
                        <label htmlFor="sp-bio">{STR.bioLabel}</label>
                        <textarea id="sp-bio" className="bio-area" rows={7} maxLength={4000}
                                  value={bioDraft} placeholder={STR.bioPh}
                                  onChange={(e) => setBioDraft(e.target.value)} />
                      </div>
                      <Button type="submit" className="sp-save" disabled={!bioDirty}>{STR.saveBio}</Button>
                    </form>
                  )}
                </div>
              )}

              {tab === 'image' && (
                <div className="ptab-pane" key="image">
                  {isGuest ? (
                    <div className="guest-card">
                      <span className={'av lg ' + (x.ph ? 'ph' : avatarClass(x.id))}>{initial}</span>
                      <h4>{STR.guestImgT}</h4>
                      <p>{STR.guestImgD}</p>
                      <Button variant="secondary" icon="lock" onClick={() => onAuth('register')}>
                        {STR.signInPrompt}
                      </Button>
                    </div>
                  ) : (
                    <div className="photo-box">
                      <div className="photo-frame">
                        {showPhoto ? (
                          <CroppedPhoto src={x.photo} crop={x.photoCrop} alt={name} onError={() => setImgErr(true)} />
                        ) : (
                          <div className="photo-empty">
                            <span className={'av lg ' + (x.ph ? 'ph' : avatarClass(x.id))}>{initial}</span>
                            <p>{STR.photoEmpty}</p>
                          </div>
                        )}
                      </div>
                      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden
                             onChange={handleFile} />
                      {photoErr && <p className="err">{photoErr}</p>}
                      {x.ph ? <p style={{ fontSize: '13px' }}>{STR.phPhotoHint}</p> : null}
                      <Button icon="upload" disabled={photoBusy || x.ph} onClick={() => fileRef.current?.click()}>
                        {photoBusy ? STR.photoUploading : (showPhoto ? STR.photoReplace : STR.photoUpload)}
                      </Button>
                      {showPhoto && (
                        <>
                          <Button variant="secondary" icon="edit" disabled={photoBusy}
                                  onClick={() => { setPhotoErr(''); setCropState({ mode: 'recrop', src: x.photo, crop: x.photoCrop }); }}>
                            {STR.adjustCrop}
                          </Button>
                          <Button variant="danger" icon="trash" disabled={photoBusy}
                                  onClick={() => onSavePhoto('', null)}>
                            {STR.photoRemove}
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
      {cropState && (
        <PhotoCropModal
          src={cropState.src}
          initialCrop={cropState.crop}
          busy={photoBusy}
          error={photoErr}
          onSave={handleCropSave}
          onClose={closeCrop}
        />
      )}
    </aside>
  );
}
