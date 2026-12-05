import { Honors } from '../../components/Honors';
import { PeriodHero } from '../../components/PeriodHero';
import { ReignPanel } from '../../components/ReignPanel';
import { StoreRanking } from '../../components/StoreRanking';
import type { Party } from '../../types';
import { MemberStatsList } from '../../components/MemberStatsList';

interface Props {
  historyData: Party[];
}

export function AllStats({ historyData }: Props) {
  return (
    <div>
      <PeriodHero parties={historyData} heading="HALL OF FAME" kingLabel="殿堂入り" periodLabel="通算" spentLabel="通算で使った金額" />
      <Honors parties={historyData} periodLabel="通算" />
      <ReignPanel parties={historyData} />
      <MemberStatsList historyArray={historyData} title="通算の番付" />
      <StoreRanking parties={historyData} periodLabel="通算" />
    </div>
  );
}
