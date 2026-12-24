import { useActivePosts } from './active-posts';
import { useMapFilters } from './map-filters';
import { filterPosts, withDistance, type Filters } from './nearby';
import { useUserPosition } from './user-position';

/** Reportes activos con su distancia. `visible` son los que pasan los filtros. */
export function useNearby(fixedFilters?: Filters) {
  const shared = useMapFilters();
  const filters = fixedFilters ?? shared;
  const { posts, ...connection } = useActivePosts();
  const { allowed, position, failed: lost } = useUserPosition();
  const all = posts && withDistance(posts, position?.coords ?? null);
  return {
    ...connection,
    filters,
    all,
    visible: all && filterPosts(all, filters),
    position,
    /** `buscando` mientras el teléfono responde; `apagada` si tiene permiso pero no responde. */
    location: position
      ? ('lista' as const)
      : allowed === false
        ? ('sin-permiso' as const)
        : lost
          ? ('apagada' as const)
          : ('buscando' as const),
  };
}
