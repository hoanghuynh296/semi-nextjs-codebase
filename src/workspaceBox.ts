// The box WorkspaceLayout and PageSkeleton shape="workspace" are measured on (#250; internal). An inline-size container
// has no width of its own, so any parent that shrinks to fit (a flex row, `items-center`, `mx-auto` in a flex column, a
// grid `auto` track, `w-fit`) would make it 0. Two boxes instead: WORKSPACE_ROOM around it is a one-column grid whose
// minmax(0, 1fr) column is 0 at its smallest and as wide as its content at its widest, and WORKSPACE_BOX in it, the
// container, claims the width of the container around it (100cqi; the window without one). So it takes the room there
// is, never more, and a block parent or a width in `className` is followed as ever.
export const WORKSPACE_ROOM = "grid grid-cols-[minmax(0,1fr)]";
export const WORKSPACE_BOX = "@container/workspace min-w-0 [contain-intrinsic-inline-size:100cqi] flex flex-col";
