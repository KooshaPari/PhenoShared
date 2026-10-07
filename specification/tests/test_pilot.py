from copy import deepcopy
import pytest
from pilot.sample_merchants import sample

def frame():
 return [{'candidate_id':f'C{i:02}','storefront_uri':f'https://store{i}.invalid','storefront_group':f'group-{i}', 'development_seen':'false', 'exposure_evidence':'synthetic exposure register rev1; reviewer fixture', 'seller_scope':'one declared direct seller','stratum':str(i%3),'eligible':'true','exclusion_reason':''} for i in range(25)]
CUR=[f'C{i:02}' for i in range(5)]
def test_sampling_deterministic_and_disjoint():
 a=sample(frame(),CUR,20261004);b=sample(list(reversed(frame())),CUR,20261004)
 assert a==b and len(a['random'])==10 and len(a['curated'])==5
 assert not set(x['candidate_id'] for x in a['random']) & set(CUR)
 assert a['outcomes'] is None
@pytest.mark.parametrize('curated',[CUR[:4],CUR+['C05'],['C00']*5,['missing']+CUR[1:]])
def test_invalid_curated(curated):
 with pytest.raises(ValueError):sample(frame(),curated,1)
def test_insufficient_frame():
 with pytest.raises(ValueError):sample(frame()[:10],CUR,1)
def test_no_unexplained_exclusion():
 rows=frame();rows[20]['eligible']='false'
 with pytest.raises(ValueError):sample(rows,CUR,1)
def test_duplicate_frame_id_rejected():
 rows=frame();rows[-1]['candidate_id']='C00'
 with pytest.raises(ValueError):sample(rows,CUR,1)


def test_development_stores_never_enter_unseen_draw():
 rows=frame()
 for row in rows[5:10]:row['development_seen']='true'
 a=sample(rows,CUR,20261004)
 assert a['development_excluded_ids']==[f'C{i:02}' for i in range(5,10)]
 assert all(int(x['candidate_id'][1:])>=10 for x in a['random'])
 assert a['protocol'].endswith('/Q5+Q10')

@pytest.mark.parametrize('field',['development_seen','exposure_evidence','storefront_group'])
def test_exposure_or_alias_review_must_not_be_missing(field):
 rows=frame();rows[10].pop(field)
 with pytest.raises(ValueError):sample(rows,CUR,1)

def test_alias_group_is_not_independent_store():
 rows=frame();rows[-1]['storefront_group']=rows[0]['storefront_group']
 with pytest.raises(ValueError):sample(rows,CUR,1)

def test_www_alias_is_not_independent_store():
 rows=frame();rows[-1]['storefront_uri']='https://www.store0.invalid./another'
 with pytest.raises(ValueError):sample(rows,CUR,1)

def test_insufficient_unseen_pool_fails_instead_of_reusing_development():
 rows=frame()
 for row in rows[5:]:row['development_seen']='true'
 with pytest.raises(ValueError):sample(rows,CUR,1)

@pytest.mark.parametrize('count',[-1,1.5,True])
def test_invalid_random_count(count):
 with pytest.raises(ValueError):sample(frame(),CUR,1,count)
