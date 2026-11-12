/**
 * Engine-generated analysis block (server component). Props are stable: season, kind, id.
 * Data: data/derived/<season>/ (built by npm run build:analysis). Grade D.
 */
import { BondAnalysis, StrategyAnalysis, OperatorAnalysis, EquipmentAnalysis } from './analysis/blocks';

export default function AnalysisSlot({ season, kind, id }: { season: string; kind: 'operator' | 'strategy' | 'equipment' | 'bond'; id: string }) {
  if (kind === 'bond') return <BondAnalysis season={season} id={id} />;
  if (kind === 'strategy') return <StrategyAnalysis season={season} id={id} />;
  if (kind === 'operator') return <OperatorAnalysis season={season} id={id} />;
  return <EquipmentAnalysis season={season} id={id} />;
}
