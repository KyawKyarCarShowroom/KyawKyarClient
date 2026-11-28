import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type Color, getGetApiCarsFiltersQueryKey, getGetApiDashboardSummaryQueryKey } from "../../../services/api";
import { mutator } from "../../../services/mutator";

type ColorPage = { items: Color[]; total: number };
type Action = { kind: "add" } | { kind: "edit" | "delete"; color: Color };

const pageSize = 20;
const colorsKey = ["/api/colors"];
const buttonClass = "min-h-11 rounded-lg border px-3 text-sm disabled:opacity-50";

export default function ColorsTab() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<Action | null>(null);
  const [name, setName] = useState("");
  const colors = useQuery({
    queryKey: [...colorsKey, page],
    queryFn: ({ signal }) => mutator<ColorPage>({
      url: "/api/colors", method: "GET", params: { page, limit: pageSize }, signal,
    }),
  });
  const mutation = useMutation({
    mutationFn: (operation: Action) => {
      if (operation.kind === "add") {
        return mutator({ url: "/api/colors", method: "POST", data: { name: name.trim() } });
      }
      const url = `/api/colors/${operation.color.id}`;
      return operation.kind === "delete"
        ? mutator({ url, method: "DELETE" })
        : mutator({ url, method: "PUT", data: { name: name.trim() } });
    },
    onSuccess: async (_, operation) => {
      if (operation.kind === "delete" && colors.data?.items.length === 1) {
        setPage((current) => Math.max(1, current - 1));
      }
      setAction(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: colorsKey }),
        queryClient.invalidateQueries({ queryKey: getGetApiCarsFiltersQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetApiDashboardSummaryQueryKey() }),
      ]);
    },
  });

  function begin(operation: Action) {
    mutation.reset();
    setName(operation.kind === "edit" ? operation.color.name : "");
    setAction(operation);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action && !mutation.isPending && (action.kind === "delete" || name.trim())) {
      mutation.mutate(action);
    }
  }

  const error = mutation.error as { payload?: { error?: string } } | null;
  const totalPages = Math.max(1, Math.ceil((colors.data?.total ?? 0) / pageSize));

  return (
    <section aria-labelledby="colors-heading">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-4 sm:px-6">
        <h2 id="colors-heading" className="text-lg font-semibold">Colors</h2>
        <button className={`${buttonClass} bg-black text-white`} onClick={() => begin({ kind: "add" })} disabled={mutation.isPending}>
          Add color
        </button>
      </div>
      {action && (
        <form onSubmit={submit} className="space-y-3 border-b bg-gray-50 px-4 py-4 sm:px-6">
          {action.kind === "delete" ? (
            <p>Delete {action.color.name}?</p>
          ) : (
            <label className="block text-sm font-medium">
              {action.kind === "edit" ? "Edit color name" : "Color name"}
              <input autoFocus required value={name} onChange={(event) => setName(event.target.value)}
                disabled={mutation.isPending} className="mt-1 block min-h-11 w-full max-w-md rounded-lg border bg-white px-3" />
            </label>
          )}
          {error && <p role="alert" className="text-sm text-red-700">{error.payload?.error ?? "Could not save the color change."}</p>}
          <div className="flex gap-2">
            <button type="button" className={buttonClass} onClick={() => setAction(null)} disabled={mutation.isPending}>Cancel</button>
            <button type="submit" className={`${buttonClass} text-white ${action.kind === "delete" ? "bg-red-700" : "bg-black"}`}
              disabled={mutation.isPending || (action.kind !== "delete" && !name.trim())}>
              {action.kind === "delete" ? "Delete color" : "Save color"}
            </button>
          </div>
        </form>
      )}
      {colors.isPending && <p role="status" className="p-4">Loading colors…</p>}
      {colors.isError && <p role="alert" className="p-4 text-red-700">Could not load colors.</p>}
      {colors.data?.items.length === 0 && <p className="p-4">No colors found.</p>}
      <ul className="divide-y">
        {colors.data?.items.map((color) => (
          <li key={color.id} className="flex items-center justify-between gap-3 px-4 py-2 sm:px-6">
            <span className="min-w-0 break-words">{color.name}</span>
            <div className="flex shrink-0 gap-2">
              <button className={buttonClass} aria-label={`Edit ${color.name}`} disabled={mutation.isPending} onClick={() => begin({ kind: "edit", color })}>Edit</button>
              <button className={`${buttonClass} text-red-700`} aria-label={`Delete ${color.name}`} disabled={mutation.isPending} onClick={() => begin({ kind: "delete", color })}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 border-t px-4 py-3 text-sm sm:px-6">
          <button className={buttonClass} disabled={page <= 1 || mutation.isPending} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {totalPages}</span>
          <button className={buttonClass} disabled={page >= totalPages || mutation.isPending} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </section>
  );
}
