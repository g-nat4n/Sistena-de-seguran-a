export interface ZoneLine {
  id: string
  name: string
  a: [number, number]
  b: [number, number]
  alertType: string
}

export interface ZonePolygon {
  id: string
  name: string
  points: [number, number][]
  alertType: string
}

export interface CameraZonesPayload {
  lines: ZoneLine[]
  polygons: ZonePolygon[]
  shelves: ZonePolygon[]
}

export interface CameraZonesResponse {
  cameraId: number
  zonesJson: string
  updatedAt: string | null
}

/** rect = área/prateleira por arraste; line = limite; polygon = forma livre */
export type ZoneDrawMode = 'rect-area' | 'rect-shelf' | 'line' | 'polygon'
