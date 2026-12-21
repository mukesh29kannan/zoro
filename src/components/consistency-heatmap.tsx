'use client';

import { useMemo, useState } from 'react';
import { Flame } from 'lucide-react';
import { buildConsistencyHeatmap, type HeatmapDay } from '@/lib/records';
import type { Session } from '@/lib/training';

type Props = {
  sessions: Session[];
  stepsByDate: Record<string, number>;
  stepGoal: number;
};

export default function ConsistencyHeatmap({ sessions, stepsByDate, stepGoal }: Props) {
  const [selected, setSelected] = useState<HeatmapDay | null>(null);
  const weeks = useMemo(
    () => buildConsistencyHeatmap(sessions, stepsByDate, stepGoal, new Date(), 12),
    [sessions, stepsByDate, stepGoal]
  );

  const activeDays = useMemo(() => weeks.flat().filter(d => d.level > 0).length, [weeks]);

  return (
    <section className="panel heatmap-panel">
      <div className="section-heading">
        <div>
          <h3>Consistency calendar</h3>
          <p>Last 12 weeks · {activeDays} active days (workouts + {stepGoal.toLocaleString()} step days)</p>
        </div>
        <span className="tag">
          <Flame size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
          12 WEEKS
        </span>
      </div>

      <div className="consistency-grid-wrap">
        <div className="consistency-day-labels" aria-hidden="true">
          <span>M</span>
          <span>W</span>
          <span>F</span>
          <span>S</span>
        </div>
        <div className="consistency-grid" role="grid" aria-label="12-week workout consistency calendar">
          {weeks.map((week, wi) => (
            <div key={wi} className="consistency-col">
              {week.map(day => (
                <button
                  type="button"
                  key={day.date}
                  className={`consistency-cell level-${day.level} ${selected?.date === day.date ? 'selected' : ''}`}
                  title={`${day.date}: ${day.workouts} workout(s), ${day.steps.toLocaleString()} steps`}
                  aria-label={`${day.date}: ${day.workouts} workouts, ${day.steps} steps`}
                  onClick={() => setSelected(day)}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="heatmap-footer">
        <span className="heatmap-selection">
          {selected
            ? `${selected.date} · ${selected.workouts} workout${selected.workouts === 1 ? '' : 's'} · ${selected.steps.toLocaleString()} steps`
            : 'Click any square to inspect daily activity.'}
        </span>
        <div className="heatmap-legend" aria-hidden="true">
          <span>Less</span>
          <i className="consistency-cell level-0" />
          <i className="consistency-cell level-1" />
          <i className="consistency-cell level-2" />
          <i className="consistency-cell level-3" />
          <span>More</span>
        </div>
      </div>
    </section>
  );
}
