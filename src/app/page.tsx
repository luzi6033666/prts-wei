import SeasonHome from '@/components/SeasonHome';
import SeasonNotice from '@/components/SeasonNotice';
import { getIndex } from '@/lib/data';

export default function Home() {
  const season = getIndex().current;
  return <><SeasonNotice season={season} /><SeasonHome season={season} /></>;
}
