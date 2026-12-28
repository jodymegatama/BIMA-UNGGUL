import { Link as LinkIcon, WarningCircle } from 'phosphor-react';
import { INDIKATOR_FIELDS } from '../../constants/indikator';
import { ratioPct } from '../../lib/capaianRows';
import Select from '../shared/Select';

/**
 * CapaianFields — field dinamis per indikator dari INDIKATOR_FIELDS (PRD §11).
 * Nilai select = enum schema lowercase. Ratio: pembilang/penyebut + preview % live.
 * Dipakai oleh CapaianFormModal (Input Capaian) dan CapaianRow (Riwayat).
 *
 * Props: values, indikatorKode, errors {key: pesan}, onChange(field, value), idPrefix (unik per form)
 */

const RADIO_COLS = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-4' };

const inputCls = (hasErr) =>
  `rounded-[12px] border-2 bg-white text-[13px] font-bold text-charcoal placeholder:text-faded focus:outline-none focus:ring-2 transition ${hasErr ? 'border-red-300 focus:border-red-400 focus:ring-red-200' : 'border-zinc-200 focus:border-eager focus:ring-eager/20'}`;

function FieldError({ msg }) {
  if (!msg) return null;
  return <div className="mt-1 flex items-center gap-1 text-[11px] font-bold text-red-600"><WarningCircle size={12} weight="fill" /> {msg}</div>;
}

function RatioPreview({ pembilang, penyebut }) {
  const p = Number(pembilang);
  const s = Number(penyebut);
  if (!Number.isFinite(p) || !Number.isFinite(s) || penyebut == null || pembilang == null || penyebut === '' || pembilang === '' || p < 0 || s < 0 || p > s) return null;
  return (
    <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-story border-2 border-[#b8eb8a] text-[11px] font-black text-eager-dark">
      {p} dari {s} = {ratioPct(p, s)}%
    </span>
  );
}

function Label({ htmlFor, field }) {
  return (
    <label htmlFor={htmlFor} className="block text-[13px] font-black text-charcoal">
      {field.label}{' '}
      {field.type === 'textarea'
        ? <span className="text-faded font-medium">(opsional)</span>
        : (field.required || field.type === 'ratio') && <span className="text-red-600">*</span>}
    </label>
  );
}

export default function CapaianFields({ values, indikatorKode, errors = {}, onChange, idPrefix = 'capaian' }) {
  // Akreditasi: tingkat dikunci Nasional, jadi pilihannya disembunyikan.
  const fields = (INDIKATOR_FIELDS[indikatorKode] || []).filter((f) => !(values.akreditasi && f.key === 'tingkatWilayah'));

  // Field teks pendek berpasangan 2 kolom; field pertama, link, rasio, pilihan, catatan selebar penuh.
  const half = fields.map((f, i) => i > 0 && (f.type === 'text' || f.type === 'number') && f.key !== 'linkBukti');
  const wideKeys = new Set();
  fields.forEach((f, i) => {
    if (!half[i]) { wideKeys.add(f.key); return; }
    let start = i; while (start > 0 && half[start - 1]) start -= 1;
    let end = i; while (end + 1 < fields.length && half[end + 1]) end += 1;
    if ((end - start + 1) % 2 === 1 && i === end) wideKeys.add(f.key); // sisa ganjil → penuh
  });
  const wide = (f) => (wideKeys.has(f.key) ? 'sm:col-span-2' : '');

  const renderField = (f) => {
    const id = `${idPrefix}-${f.key}`;
    const err = errors[f.key];

    if (f.type === 'ratio') {
      return (
        <div key={f.key} className={wide(f)}>
          <Label htmlFor={id} field={f} />
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <input
                id={id}
                name={`${id}-pembilang`}
                type="number"
                min={0}
                autoComplete="off"
                value={values.pembilang ?? ''}
                onChange={(e) => onChange('pembilang', e.target.value)}
                placeholder={f.pembilangLabel || 'X'}
                aria-label={f.pembilangLabel || 'Pembilang'}
                className={`h-12 w-[120px] px-3 ${inputCls(err)}`}
              />
              <span className="text-[12px] font-black text-pencil">dari</span>
              <input
                name={`${id}-penyebut`}
                type="number"
                min={0}
                autoComplete="off"
                value={values.penyebut ?? ''}
                onChange={(e) => onChange('penyebut', e.target.value)}
                placeholder={f.penyebutLabel || 'Y'}
                aria-label={f.penyebutLabel || 'Penyebut'}
                className={`h-12 w-[120px] px-3 ${inputCls(err)}`}
              />
            </div>
            <RatioPreview pembilang={values.pembilang} penyebut={values.penyebut} />
          </div>
          <FieldError msg={err} />
          {!err && f.help && <div className="text-[11px] font-medium text-faded mt-1">{f.help}</div>}
        </div>
      );
    }

    if (f.type === 'checkbox') {
      return (
        <div key={f.key} className={wide(f)}>
          <label className="flex items-center gap-2.5 min-h-12 px-3.5 py-2 rounded-[12px] border-2 border-zinc-200 bg-white cursor-pointer focus-within:ring-2 focus-within:ring-eager/20">
            <input
              type="checkbox" id={id} name={id} checked={!!values[f.key]} className="w-4 h-4 accent-eager"
              onChange={(e) => {
                onChange(f.key, e.target.checked);
                if (e.target.checked) onChange('tingkatWilayah', 'nasional');
              }}
            />
            <span className="text-[13px] font-black text-charcoal">{f.label}</span>
          </label>
          {f.help && <div className="text-[11px] font-medium text-faded mt-1">{f.help}</div>}
        </div>
      );
    }

    if (f.type === 'select' && (f.options || []).length <= 4) {
      return (
        <fieldset key={f.key} className={wide(f)}>
          <legend className="block text-[13px] font-black text-charcoal">{f.label} <span className="text-red-600">*</span></legend>
          <div className={`mt-1.5 grid grid-cols-2 gap-2 ${RADIO_COLS[f.options.length] || ''}`}>
            {f.options.map((opt) => {
              const on = values[f.key] === opt.value;
              return (
                <label key={opt.value} className={`flex items-center gap-2.5 h-12 px-3.5 rounded-[12px] border-2 cursor-pointer transition focus-within:ring-2 focus-within:ring-eager/20 ${on ? 'border-eager bg-story/40' : err ? 'border-red-300 bg-white' : 'border-zinc-200 bg-white hover:border-zinc-300'}`}>
                  <input type="radio" name={id} value={opt.value} checked={on} onChange={() => onChange(f.key, opt.value)} className="w-4 h-4 accent-eager" />
                  <span className="text-[13px] font-black text-charcoal">{opt.label}</span>
                </label>
              );
            })}
          </div>
          <FieldError msg={err} />
        </fieldset>
      );
    }

    if (f.type === 'select') {
      return (
        <div key={f.key} className={wide(f)}>
          <Label htmlFor={id} field={f} />
          <div className="mt-1.5">
            <Select
              variant="field" size="lg" id={id} name={id} value={values[f.key] ?? ''} error={err}
              onChange={(v) => onChange(f.key, v)} placeholder={f.placeholder || 'Pilih...'}
              options={(f.options || []).map((opt) => ({ value: opt.value, label: opt.label }))}
            />
          </div>
          <FieldError msg={err} />
        </div>
      );
    }

    if (f.type === 'textarea') {
      return (
        <div key={f.key} className={wide(f)}>
          <Label htmlFor={id} field={f} />
          <textarea
            id={id}
            name={id}
            value={values[f.key] ?? ''}
            onChange={(e) => onChange(f.key, e.target.value)}
            placeholder={f.placeholder || 'Catatan...'}
            rows={3}
            className="mt-1.5 w-full px-3 py-2 rounded-[12px] border-2 border-zinc-200 bg-white text-[13px] font-medium text-charcoal placeholder:text-faded focus:outline-none focus:border-eager focus:ring-2 focus:ring-eager/20 transition resize-none"
          />
        </div>
      );
    }

    // text | number
    const isLink = f.key === 'linkBukti';
    return (
      <div key={f.key} className={wide(f)}>
        <Label htmlFor={id} field={f} />
        <div className="relative mt-1.5">
          {isLink && <LinkIcon size={14} weight="bold" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-faded pointer-events-none" />}
          <input
            id={id}
            name={id}
            type={f.type === 'number' ? 'number' : 'text'}
            min={f.min}
            autoComplete="off"
            value={values[f.key] ?? ''}
            onChange={(e) => onChange(f.key, e.target.value)}
            placeholder={f.placeholder}
            className={`w-full h-12 ${isLink ? 'pl-10 pr-4' : 'px-4'} ${inputCls(err)}`}
          />
        </div>
        <FieldError msg={err} />
        {!err && f.help && <div className="text-[11px] font-medium text-faded mt-1">{f.help}</div>}
      </div>
    );
  };

  return <div className="grid sm:grid-cols-2 gap-x-3 gap-y-4">{fields.map(renderField)}</div>;
}
