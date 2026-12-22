# Intermediate builds

Read the repository README for the repeat procedure. Code snapshots correspond to the recorded experiment. Generated results belong outside Git.

## Source variants

Each named directory is the complete src tree. The runner materializes a fresh temporary project per stage using the shared app shell, tests, TS configuration and Vite configuration. It never overwrites the original src. The production stages are cumulative.

1. baseline preserves the original 10,000 records, 650 ms simulated API, full table and eager imports.
2. memo introduces React.memo rows, useMemo for filtering and the project index, useCallback for the status dispatch and a disabled fieldset to avoid invalidating every row prop during writes. The filtered list still depends on the task array. The index prop changes when filtering. First mount still creates every row.
3. window uses a fixed 56 px row height, 392 px region, four overscan rows per side and an extra retained focus row when needed. Spacer rows represent omitted records. Filter changes remount the viewport. The CSS truncates long titles with a title attribute and retains their DOM text. Check zoom, keyboard focus and long names manually. Pagination would avoid spacer logic but change scrolling.
4. optimized defers Tasks and Projects using React.lazy and Suspense. Analytics remains eager. Compare JS at startup and after the first Tasks visit. Deferred requests may delay first navigation. Memoized values use memory and the window adds interaction complexity.
