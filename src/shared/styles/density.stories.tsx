import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import "./density.stories.css";

const presets = [
  { name: "Small", value: "small", scale: "-2", offset: "-8px" },
  { name: "Medium", value: "medium", scale: "0", offset: "0px" },
  { name: "Large", value: "large", scale: "+2", offset: "+8px" },
] as const;

function DensityScale() {
  return (
    <main className="density-sheet">
      <h1 className="density-heading">Density</h1>
      <p>
        Compare the same content and controls at each density. Text and icon sizes stay fixed;
        controls retain at least 48x48px hit targets. The rows are not interactive controls.
      </p>
      <div className="density-grid">
        {presets.map((preset) => (
          <section
            className="density-card"
            data-density={preset.value}
            aria-label={`${preset.name} density`}
            key={preset.value}
          >
            <h2>{preset.name}</h2>
            <p>
              Scale {preset.scale}; offset {preset.offset}
            </p>
            <ul className="density-list">
              <li>Design review</li>
              <li>Team planning</li>
              <li>Project update</li>
            </ul>
            <div className="density-controls">
              <Button icon={<MdSymbol>add</MdSymbol>}>Create event</Button>
              <IconButton aria-label="Favourite" icon={<MdSymbol>favorite</MdSymbol>} />
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}

const meta = preview.meta({
  title: "Foundations/Density",
  component: DensityScale,
  parameters: { layout: "fullscreen" },
});

export const Scale = meta.story({});
