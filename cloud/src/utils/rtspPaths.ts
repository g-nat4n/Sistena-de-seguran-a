/**
 * Caminhos RTSP conhecidos por fabricante, sempre no SUBFLUXO (o que a IA analisa:
 * ~640x360, 5 q/s). Espelha a tabela `fabricantes_rtsp` do planejamento
 * (planejamento/prototipo/banco/schema.sql). Quando a issue I1 levar essa tabela
 * para o banco, este arquivo passa a vir da API.
 */
export interface FabricanteRtsp {
  id: string
  label: string
  porta: number
  /** {canal} é trocado pelo número do canal (1, 2, 3...). */
  subfluxo: string
}

export const FABRICANTES: FabricanteRtsp[] = [
  {
    id: 'intelbras',
    label: 'Intelbras (DVR, NVR ou câmera)',
    porta: 554,
    subfluxo: '/cam/realmonitor?channel={canal}&subtype=1',
  },
  {
    id: 'dahua',
    label: 'Dahua',
    porta: 554,
    subfluxo: '/cam/realmonitor?channel={canal}&subtype=1',
  },
  {
    id: 'hikvision',
    label: 'Hikvision',
    porta: 554,
    subfluxo: '/Streaming/Channels/{canal}02',
  },
]

export function buildSubstreamPath(fabricanteId: string, canal: number) {
  const fab = FABRICANTES.find((f) => f.id === fabricanteId) ?? FABRICANTES[0]
  return fab.subfluxo.replace('{canal}', String(canal))
}

export function isIpv4(value: string) {
  const parts = value.trim().split('.')
  if (parts.length !== 4) return false
  return parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255)
}
