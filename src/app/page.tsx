import SeasonHome from '@/components/SeasonHome';
import { getIndex } from '@/lib/data';

export default function Home() {
  return <SeasonHome season={getIndex().current} />;
}
