/**
 * Engine-generated analysis block (server component). Props: season, kind, id (+ optional full for long-form guide pages).
 * Data: data/derived/<season>/ (built by npm run build:analysis). Grade D.
 */
import { BondAnalysis, StrategyAnalysis, OperatorAnalysis, EquipmentAnalysis } from './analysis/blocks';

export default function AnalysisSlot({ season, kind, id, full = false }: { season: string; kind: 'operator' | 'strategy' | 'equipment' | 'bond'; id: string; full?: boolean }) {
  if (kind === 'bond') return <BondAnalysis season={season} id={id} full={full} />;
  if (kind === 'strategy') return <StrategyAnalysis season={season} id={id} />;
  if (kind === 'operator') return <OperatorAnalysis season={season} id={id} />;
  return <EquipmentAnalysis season={season} id={id} />;
}
