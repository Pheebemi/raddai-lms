import { CLASS_LEVELS } from '@/lib/class-levels';

const STAGES = [
  {
    name: 'Nursery and primary',
    ages: 'Ages 3 to 11',
    match: (grade: number) => grade <= 6,
    bar: 'bg-ochre text-[oklch(0.285_0.085_17)]',
    items: ['Play-based learning', 'Basic literacy and numeracy', 'Social skills', 'Creative arts and music'],
  },
  {
    name: 'Junior secondary',
    ages: 'Ages 12 to 14',
    match: (grade: number) => grade >= 7 && grade <= 9,
    bar: 'bg-clay text-white',
    items: ['Core subjects curriculum', 'Computer studies', 'Practical skills', 'Career guidance'],
  },
  {
    name: 'Senior secondary',
    ages: 'Ages 15 to 17',
    match: (grade: number) => grade >= 10,
    bar: 'bg-wine text-white dark:bg-[oklch(0.42_0.12_18)]',
    items: ['WAEC and NECO preparation', 'Advanced sciences and maths', 'Entrepreneurship', 'University preparation'],
  },
];

/** Every class in the school as a flight of stairs, Pre-Nursery at the bottom and SS 3 at the top. */
export function ClassStairs() {
  const last = CLASS_LEVELS.length - 1;
  return (
    <div>
      <ol className="flex h-72 items-end gap-0.5 sm:h-96 sm:gap-1.5" aria-label="Classes from Pre-Nursery to SS 3">
        {CLASS_LEVELS.map((level, i) => (
          <li
            key={level.grade}
            style={{ height: `${36 + (64 * i) / last}%` }}
            className={`flex min-w-0 flex-1 justify-center rounded-t-md pt-3 sm:rounded-t-lg ${STAGES.find(s => s.match(level.grade))!.bar}`}
          >
            <span className="self-start rotate-180 text-[13px] leading-none font-semibold whitespace-nowrap [writing-mode:vertical-rl] sm:text-base">
              {level.label}
            </span>
          </li>
        ))}
      </ol>
      <div className="grid gap-x-8 gap-y-10 border-t-4 border-foreground pt-8 md:grid-cols-3">
        {STAGES.map(stage => (
          <div key={stage.name}>
            <h3 className="flex items-center gap-3 font-display text-2xl font-bold">
              <span className={`size-4 shrink-0 rounded-sm ${stage.bar}`} />
              {stage.name}
            </h3>
            <p className="mt-1 text-muted-foreground">{stage.ages}</p>
            <ul className="mt-4 space-y-1.5">
              {stage.items.map(item => <li key={item}>{item}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
