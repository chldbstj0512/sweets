export default function Loading() {
  return (
    <div className="px-5 pt-6 animate-pulse" aria-busy="true" aria-label="불러오는 중">
      <div className="h-7 w-28 rounded-lg bg-[#ece7de]" />
      <div className="h-4 w-48 rounded mt-3 bg-[#ece7de]" />
      <div className="card h-24 mt-6" />
      <div className="card h-24 mt-3" />
    </div>
  );
}
