import type { ComponentType } from "react";
import { motion } from "motion/react";
import { cn } from "cn";
import { getToolName, type DynamicToolUIPart, type ToolUIPart } from "ai";
import type { ToolName, Tools } from "@/lib/ai/agent/tools";
import RippleSkip from "@/components/chat/ripple-skip";
import RippleMidi from "@/components/chat/ripple-midi";

type WidgetProps = {
  part: ToolUIPart | DynamicToolUIPart;
  hasResponse?: boolean;
};

const widgets: Partial<Record<ToolName, ComponentType<WidgetProps>>> = {
  get_weather: WeatherWidget,
  play_game: GameWidget,
  play_midi: MidiWidget,
};

function hasWidget(name: string): name is ToolName {
  return name in widgets;
}

export default function ToolWidget({ part }: WidgetProps) {
  if (part.state !== "output-available") return null;

  const name = getToolName(part);
  if (!hasWidget(name)) return null;

  const Widget = widgets[name];
  return Widget ? (
    <motion.div
      initial={{ opacity: 0, filter: "blur(4px)", y: 12 }}
      animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
      transition={{ duration: 0.2 }}
      className="mb-2"
    >
      <Widget part={part} />
    </motion.div>
  ) : null;
}

function GameWidget({ part }: WidgetProps) {
  const data = part.output as Tools["play_game"]["output"] | undefined;

  if (!data || typeof data !== "object") {
    return <p className="text-sm text-zinc-50/60">Game unavailable.</p>;
  }

  return (
    <section
      className="w-full overflow-clip rounded-2xl"
      aria-label="game"
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <RippleSkip />
    </section>
  );
}

function MidiWidget({ part }: WidgetProps) {
  const data = part.output as Tools["play_midi"]["output"] | undefined;

  if (!data || typeof data !== "object" || !("notes" in data)) {
    return <p className="text-sm text-zinc-50/60">Tune unavailable.</p>;
  }

  return (
    <section
      className="w-full overflow-clip rounded-2xl"
      aria-label="midi tune"
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <RippleMidi notes={data.notes} />
    </section>
  );
}

function WeatherWidget({ part }: WidgetProps) {
  const data = part.output as Tools["get_weather"]["output"] | undefined;

  if (!data || typeof data !== "object" || !("city" in data)) {
    return <p className="text-sm text-zinc-50/60">Weather unavailable.</p>;
  }

  return (
    <section
      className="w-full rounded-2xl p-4 flex flex-col gap-3 bg-zinc-900/60"
      aria-label={`Weather for ${data.city}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-0.5 min-w-0">
          <h3 className="text-lg font-medium text-zinc-50 truncate">
            {data.city}
          </h3>
          <p className="text-sm text-zinc-50/60">{data.condition}</p>
        </div>
        <p className="text-4xl font-semibold tabular-nums text-zinc-50 shrink-0">
          {data.temperatureC}°
          <span className="text-lg font-normal text-zinc-50/50">C</span>
        </p>
      </div>

      <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-zinc-50/60">
        <div className="flex gap-2">
          <dt>Humidity</dt>
          <dd className="text-zinc-50/90 tabular-nums">
            {data.humidityPercent}%
          </dd>
        </div>
        <div className="flex gap-2">
          <dt>Wind</dt>
          <dd className="text-zinc-50/90 tabular-nums">{data.windKph} km/h</dd>
        </div>
      </dl>

      {data.forecast.length > 0 && (
        <ul className="flex flex-col gap-2 border-t border-zinc-50/10 pt-3">
          {data.forecast.map((day, idx) => (
            <motion.li
              key={day.day}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.1 }}
              className="flex items-center justify-between gap-3 text-sm"
            >
              <span className="text-zinc-50/60 w-24 shrink-0">{day.day}</span>
              <span className="text-zinc-50/90 flex-1 truncate">
                {day.condition}
              </span>
              <span
                className={cn(
                  "tabular-nums text-zinc-50/90 shrink-0",
                  "text-right",
                )}
              >
                {day.highC}° / {day.lowC}°
              </span>
            </motion.li>
          ))}
        </ul>
      )}
    </section>
  );
}
