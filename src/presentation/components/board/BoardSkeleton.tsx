export default function BoardSkeleton() {
  return (
    <div className="flex h-full gap-3 overflow-hidden px-1">
      {Array.from({ length: 4 }).map((_, colIdx) => (
        <div
          key={colIdx}
          className="flex w-[288px] shrink-0 flex-col rounded-xl border border-[#DDE3EE] bg-[#F7F9FC] shadow-[0_1px_3px_rgba(10,22,40,0.06)]"
        >
          {/* Column header skeleton */}
          <div className="flex items-center gap-2 rounded-t-xl border-b border-[#E8EEF7] bg-white px-3 py-2.5">
            <div className="h-3 w-3 animate-pulse rounded bg-[#E8EEF7]" />
            <div className="h-3 flex-1 animate-pulse rounded bg-[#E8EEF7]" />
            <div className="h-3 w-6 animate-pulse rounded-full bg-[#EDF2FB]" />
          </div>

          {/* Task card skeletons */}
          <div className="flex flex-1 flex-col gap-1.5 p-2">
            {Array.from({ length: colIdx === 1 ? 5 : colIdx === 2 ? 3 : 4 }).map((__, taskIdx) => (
              <div
                key={taskIdx}
                className="rounded-lg border border-l-4 border-[#E3EAF5] bg-white px-2.5 pb-2 pt-2.5 shadow-[0_1px_2px_rgba(10,22,40,0.04)]"
                style={{ borderLeftColor: ['#10B981', '#F59E0B', '#F97316', '#EF4444'][taskIdx % 4] }}
              >
                {/* Label pills */}
                {taskIdx % 3 === 0 && (
                  <div className="mb-1.5 flex gap-1">
                    <div className="h-3.5 w-10 animate-pulse rounded-full bg-[#EDF2FB]" />
                    <div className="h-3.5 w-14 animate-pulse rounded-full bg-[#FEF9EC]" />
                  </div>
                )}
                {/* Title */}
                <div className="h-3 w-full animate-pulse rounded bg-[#EAEFF8]" />
                {taskIdx % 2 === 0 && (
                  <div className="mt-1.5 h-3 w-3/4 animate-pulse rounded bg-[#F2F5FA]" />
                )}
                {/* Footer */}
                <div className="mt-2.5 flex items-center justify-between">
                  <div className="h-2.5 w-14 animate-pulse rounded bg-[#F2F5FA]" />
                  <div className="flex -space-x-1">
                    <div className="h-5 w-5 animate-pulse rounded-full bg-[#EDF2FB]" />
                    {taskIdx % 2 === 0 && <div className="h-5 w-5 animate-pulse rounded-full bg-[#F2F5FA]" />}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Add task button skeleton */}
          <div className="px-2 pb-2">
            <div className="mt-1 h-8 w-full animate-pulse rounded-lg border border-dashed border-[#DDE3EE] bg-white" />
          </div>
        </div>
      ))}
    </div>
  )
}
