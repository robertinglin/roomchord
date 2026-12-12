import React, { useEffect, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { SOUND_PACKS, previewSound, setSoundSettings, soundSettings, subscribeSoundSettings } from "@shared/lib/sound";
import { Switch } from "@shared/ui/SettingsControls";
import { range } from "@shared/ui/manage.styles";
import { voiceSettingsStyles as vs } from "@entities/chat/ui/voiceSettings.styles";

function rangeFill(value: number) {
  return { "--fill": `${Math.max(0, Math.min(100, value))}%` } as React.CSSProperties;
}

export function SoundSettings() {
  const [settings, setSettings] = useState(soundSettings);
  useEffect(() => subscribeSoundSettings(setSettings), []);
  const volume = Math.round(settings.volume * 100);

  return (
    <section {...stylex.props(vs.section)} aria-labelledby="sound-settings-heading">
      <header {...stylex.props(vs.sectionHead)}>
        <strong id="sound-settings-heading" {...stylex.props(vs.eyebrow)}>Sounds</strong>
        <span {...stylex.props(vs.sectionDesc)}>Cues for new messages, mentions, calls and voice rooms.</span>
      </header>
      <div {...stylex.props(vs.card)}>
        <div {...stylex.props(vs.row)}>
          <span {...stylex.props(vs.rowCopy)}><span {...stylex.props(vs.rowTitle)}>Interaction sounds</span><span {...stylex.props(vs.rowDesc)}>Play a sound when something happens.</span></span>
          <Switch checked={settings.enabled} onChange={(enabled) => { setSoundSettings({ enabled }); if (enabled) previewSound("message"); }} aria-label="Interaction sounds" />
        </div>
        {settings.enabled ? <>
          <div {...stylex.props(vs.divider)} />
          <span {...stylex.props(vs.rowCopy)}>
            <span {...stylex.props(vs.rowTitle)}>Sound volume</span>
            <div {...stylex.props(vs.sliderRow)}>
              <input aria-label="Sound volume" type="range" min="0" max="100" value={volume} style={rangeFill(volume)}
                onChange={(event) => setSoundSettings({ volume: Number(event.target.value) / 100 })}
                onPointerUp={() => previewSound("message")} onKeyUp={() => previewSound("message")} {...stylex.props(range.range)} />
              <span {...stylex.props(range.rangeVal)}>{volume}%</span>
            </div>
          </span>
        </> : null}
      </div>
      {settings.enabled ? (
        <div {...stylex.props(vs.modeGrid)} role="radiogroup" aria-label="Sound pack">
          {SOUND_PACKS.map((pack) => {
            const selected = settings.pack === pack.id || (pack === SOUND_PACKS[0] && !SOUND_PACKS.some((item) => item.id === settings.pack));
            return (
              <button key={pack.id} type="button" role="radio" aria-checked={selected}
                onClick={() => { setSoundSettings({ pack: pack.id }); previewSound("mention"); }}
                {...stylex.props(vs.mode, selected && vs.modeSelected)}>
                <span {...stylex.props(vs.radio, selected && vs.radioSelected)}>{selected ? <span {...stylex.props(vs.radioDot)} /> : null}</span>
                <span {...stylex.props(vs.modeCopy)}><span {...stylex.props(vs.modeTitle)}>{pack.name}</span><span {...stylex.props(vs.modeDesc)}>{pack.description}</span></span>
              </button>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
