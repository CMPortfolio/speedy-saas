import type { AppError, Result } from '@speedy/lib/result';

/**
 * The seams between the planner and whoever finds addresses and measures drives. OSM today;
 * Google can be swapped in later through env (a follow-up, required before paid marketing).
 */
export interface LatLon {
  lat: number;
  lon: number;
}

export interface Place extends LatLon {
  /** The address as the provider resolved it, used for the Maps link. */
  address: string;
}

export interface Geocoder {
  /** `null` when nothing matches; an error when the provider failed or is busy. */
  geocode(query: string): Promise<Result<Place | null, AppError>>;
}

export interface Matrix {
  /** seconds[i][j]: drive time from point i to point j. */
  seconds: number[][];
  /** meters[i][j]: drive distance from point i to point j. */
  meters: number[][];
}

export interface MatrixProvider {
  table(points: readonly LatLon[]): Promise<Result<Matrix, AppError>>;
}
