function SkeletonCard() {
  return (
    <div className="animate-pulse overflow-hidden rounded-2xl border border-[#E2EAF5] bg-white p-4 shadow-[0_2px_8px_rgba(15,31,58,0.04)]">
      <div className="mb-4 flex items-center gap-3">
        <div className="h-12 w-12 rounded-xl bg-[#E8EFF8]" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-4 w-3/4 rounded bg-[#E8EFF8]" />
          <div className="h-3 w-1/2 rounded bg-[#E8EFF8]" />
        </div>
      </div>
      <div className="mb-3 h-10 rounded-xl bg-[#E8EFF8]" />
      <div className="mb-3 h-14 rounded-xl bg-[#F0F4FA]" />
      <div className="flex flex-wrap gap-2">
        <div className="h-6 w-18 rounded-full bg-[#E8EFF8]" />
        <div className="h-6 w-14 rounded-full bg-[#E8EFF8]" />
        <div className="h-6 w-20 rounded-full bg-[#E8EFF8]" />
      </div>
    </div>
  )
}

export default function WorkspaceSkeletons() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, index) => (
        <SkeletonCard key={index} />
      ))}
    </div>
  )
}
