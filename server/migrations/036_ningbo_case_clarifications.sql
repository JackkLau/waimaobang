UPDATE team_articles
SET template = replace(
    template,
    '单价 [ ] + 补配件每套 [ ]；整单运费 [ ]；其他费用 [ ]',
    '单价 / unit price [ ]，补配件每套 / extra parts per kit [ ]，整单运费 / freight per order [ ]，其他费用 / other charges [ ]'
)
WHERE id = 'kb-sourcing-nb-mop-compare' AND revision = 1 AND editor = '系统内置';

UPDATE team_articles
SET body = replace(body, '从两批成品各抽一箱，挑一张椅子', '从两批成品各抽一箱，再从每箱各选一张椅子')
WHERE id = 'kb-sourcing-nb-folding-chair-audit' AND revision = 1 AND editor = '系统内置';
