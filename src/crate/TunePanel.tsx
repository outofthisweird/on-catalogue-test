import React, { useState } from 'react';
import { DEFAULT_PARAMS, type CrateParams } from './crateLayout';

interface Row {
  key: keyof CrateParams;
  label: string;
  min: number;
  max: number;
  step: number;
}

const ROWS: Row[] = [
  { key: 'cardWidth', label: '카드 폭', min: 500, max: 1000, step: 10 },
  { key: 'centerY', label: '중앙 높이', min: 400, max: 700, step: 2 },
  { key: 'perspective', label: '원근 거리', min: 600, max: 4000, step: 50 },
  { key: 'tiltMax', label: '최대 기울기', min: 20, max: 85, step: 1 },
  { key: 'centerTilt', label: '중앙 카드 기울기', min: -40, max: 20, step: 1 },
  { key: 'tiltSharpness', label: '넘김 날카로움', min: 0.3, max: 5, step: 0.05 },
  { key: 'skimCenter', label: '넘길 때 중앙 눕힘', min: 20, max: 89, step: 1 },
  { key: 'skimEdge', label: '넘어가는 순간 눕힘', min: 40, max: 89, step: 1 },
  { key: 'skimCross', label: '넘어가는 위치(장)', min: 0.1, max: 2, step: 0.05 },
  { key: 'skimTilt', label: '넘길 때 바깥 눕힘', min: 20, max: 89, step: 1 },
  { key: 'skimRange', label: '넘길 때 눕힘 범위', min: 0.5, max: 8, step: 0.1 },
  { key: 'spreadY', label: '세로 펼침', min: 200, max: 700, step: 5 },
  { key: 'spreadFalloff', label: '간격 압축', min: 1, max: 8, step: 0.1 },
  { key: 'depthUp', label: '위쪽 깊이', min: -200, max: 800, step: 10 },
  { key: 'depthDown', label: '아래쪽 깊이', min: -200, max: 800, step: 10 },
  { key: 'frontLean', label: 'C: 눕힘 비율', min: 0.3, max: 1.2, step: 0.02 },
  { key: 'dofBlur', label: '흐림 단계(장당)', min: 0, max: 3, step: 0.05 },
  { key: 'dofMax', label: '흐림 최대 단계', min: 0, max: 3, step: 0.1 },
  { key: 'frontFade', label: 'C: 앞 카드 투명해짐(장당)', min: 0, max: 0.5, step: 0.01 },
  { key: 'frontNear', label: 'C: 아래 카드 앞으로', min: 0, max: 500, step: 10 },
  { key: 'liftBase', label: '중앙 기본 솟음', min: 0, max: 200, step: 2 },
  { key: 'liftSettled', label: '멈춤 솟음', min: 0, max: 300, step: 2 },
  { key: 'riseSettled', label: '멈춤 상승', min: 0, max: 60, step: 1 },
  { key: 'zoomSettled', label: '멈춤 확대', min: 0, max: 0.2, step: 0.005 },
  { key: 'gapSettled', label: '멈춤 간격', min: 0, max: 120, step: 2 },
  { key: 'dragPerCard', label: '한 장당 드래그', min: 30, max: 250, step: 2 },
  { key: 'inertia', label: '관성', min: 0, max: 0.8, step: 0.01 },
  { key: 'stiffness', label: '스냅 강도', min: 20, max: 500, step: 5 },
  { key: 'settleDelay', label: '솟기 전 대기(ms)', min: 0, max: 600, step: 10 },
  { key: 'settleTime', label: '솟는 속도(ms)', min: 20, max: 500, step: 5 },
];

/** Live sliders for the stack geometry (?view=crate&tune=1), so the feel can be tuned on the iPad */
export const TunePanel: React.FC<{ params: CrateParams; onChange: (next: CrateParams) => void }> = ({
  params,
  onChange,
}) => {
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const changed = Object.fromEntries(
      Object.entries(params).filter(([k, v]) => DEFAULT_PARAMS[k as keyof CrateParams] !== v)
    );
    try {
      await navigator.clipboard.writeText(JSON.stringify(changed, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      window.prompt('값을 복사하세요', JSON.stringify(changed));
    }
  };

  return (
    <div
      className="absolute"
      style={{ right: 12, bottom: 12, zIndex: 9000, width: open ? 280 : 'auto', touchAction: 'auto' }}
      onPointerDown={(ev) => ev.stopPropagation()}
      onWheel={(ev) => ev.stopPropagation()}
    >
      <div
        className="rounded-md text-[11px] text-black"
        style={{ background: 'rgba(255,255,255,0.92)', border: '1px solid #ccc', backdropFilter: 'blur(6px)' }}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <button type="button" className="font-semibold" onClick={() => setOpen((v) => !v)}>
            {open ? '튜닝 접기' : '튜닝'}
          </button>
          {open && (
            <div className="flex gap-3">
              <button type="button" onClick={() => onChange({ ...DEFAULT_PARAMS })}>
                초기화
              </button>
              <button type="button" onClick={copy}>
                {copied ? '복사됨' : '바뀐 값 복사'}
              </button>
            </div>
          )}
        </div>
        {open && (
          <div className="max-h-[60vh] overflow-y-auto px-3 pb-3" style={{ touchAction: 'pan-y' }}>
            {ROWS.map((row) => (
              <label key={row.key} className="mt-1.5 block">
                <div className="flex justify-between">
                  <span>{row.label}</span>
                  <span className="tabular-nums">{params[row.key]}</span>
                </div>
                <input
                  type="range"
                  className="w-full"
                  min={row.min}
                  max={row.max}
                  step={row.step}
                  value={params[row.key]}
                  onChange={(ev) => onChange({ ...params, [row.key]: Number(ev.target.value) })}
                />
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
