// The box WorkspaceLayout and PageSkeleton shape="workspace" are measured on (#250; internal). An inline-size container
// has no width of its own, so any parent that shrinks to fit (a flex row, `items-center`, `mx-auto` in a flex column, a
// grid `auto` track, `w-fit`) would make it 0. Two boxes instead: WORKSPACE_ROOM around it is a one-column grid whose
// minmax(0, 1fr) column keeps the layout from spilling over its parent, and WORKSPACE_BOX in it, the container, asks for the
// width of the container around it (100cqi; the window without one) and is then held to the column (min and max 100%).
// Not contain-intrinsic-inline-size: Safari has it from 17 only. A block parent or a width in `className` is followed as
// ever. In any other parent the layout asks for that container's width: in one wider than its container it gets no
// more, one that is `max-content` wide becomes as wide as the container, and one that is `min-content` wide gets 0.
// The box is the grid's only item: its row is 1fr and it stretches, so alignment classes meant for the regions
// (`items-*`, `justify-items-*`, `content-*`) cannot move or shrink it.
export const WORKSPACE_ROOM = "grid grid-cols-[minmax(0,1fr)] grid-rows-[1fr]";
export const WORKSPACE_BOX = "@container/workspace w-[100cqi] min-w-full max-w-full self-stretch flex flex-col";
