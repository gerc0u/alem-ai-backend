function Block({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-xl bg-[#EAEFF8] ${className}`} />
}

export default function ProfileSkeletons() {
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      <div className="xl:col-span-4">
        <div className="rounded-2xl border border-[#DDE3EE] bg-white p-5">
          <div className="mb-4 flex items-center gap-3">
            <Block className="h-16 w-16 rounded-2xl" />
            <div className="flex-1 space-y-2">
              <Block className="h-4 w-40" />
              <Block className="h-3 w-28" />
              <Block className="h-3 w-44" />
            </div>
          </div>
          <Block className="mb-4 h-6 w-24" />
          <div className="space-y-2">
            <Block className="h-9 w-full" />
            <Block className="h-9 w-full" />
            <Block className="h-9 w-full" />
            <Block className="h-9 w-full" />
          </div>
        </div>
      </div>
      <div className="space-y-5 xl:col-span-8">
        <div className="rounded-2xl border border-[#DDE3EE] bg-white p-5">
          <Block className="mb-2 h-4 w-40" />
          <Block className="mb-4 h-3 w-52" />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Block className="h-20 w-full" />
            <Block className="h-20 w-full" />
            <Block className="h-20 w-full" />
          </div>
        </div>
        <div className="rounded-2xl border border-[#DDE3EE] bg-white p-5">
          <Block className="mb-4 h-4 w-36" />
          <div className="space-y-4">
            <Block className="h-10 w-full" />
            <Block className="h-10 w-full" />
            <Block className="h-10 w-full" />
            <Block className="h-10 w-full" />
            <Block className="h-10 w-full" />
          </div>
        </div>
      </div>
    </div>
  )
}
