CREATE TABLE td_containers (
  id text PRIMARY KEY,
  batch_id text NOT NULL REFERENCES td_batches,
  container_no text NOT NULL,
  leg text NOT NULL CHECK (leg IN ('起运港','目的港')),
  loaded timestamptz,
  load_evidence text NOT NULL DEFAULT '',
  picked_up timestamptz,
  returned timestamptz,
  pickup_evidence text NOT NULL DEFAULT '',
  return_evidence text NOT NULL DEFAULT '',
  UNIQUE(batch_id,container_no,leg),
  CHECK(loaded IS NULL OR (leg='起运港' AND returned IS NOT NULL AND loaded>=returned)),
  CHECK (returned IS NULL OR (picked_up IS NOT NULL AND returned>=picked_up))
);

CREATE TABLE td_free_times (
  id text PRIMARY KEY,
  container_id text NOT NULL REFERENCES td_containers,
  category text NOT NULL CHECK (category IN ('场外用箱','场内用箱','合并用箱','码头堆存')),
  provider text NOT NULL,
  owner text NOT NULL,
  zone text NOT NULL,
  anchor text NOT NULL CHECK (anchor IN ('卸船','可提货','提箱','重箱进港','约定事件')),
  anchor_date date,
  free_days integer NOT NULL CHECK(free_days BETWEEN 0 AND 365),
  start_included boolean NOT NULL,
  end_included boolean NOT NULL,
  free_calendar text NOT NULL CHECK(free_calendar IN ('自然日','工作日')),
  charge_calendar text NOT NULL CHECK(charge_calendar IN ('自然日','工作日')),
  holidays date[] NOT NULL DEFAULT '{}',
  extra_days date[] NOT NULL DEFAULT '{}',
  currency text NOT NULL,
  basis text NOT NULL,
  terms_evidence text NOT NULL,
  override_date date,
  override_reason text NOT NULL DEFAULT '',
  actual numeric(20,4) CHECK(actual>=0),
  bill text NOT NULL DEFAULT '',
  variance_note text NOT NULL DEFAULT '',
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((anchor IN ('提箱','重箱进港'))=(anchor_date IS NULL)),
  CHECK ((actual IS NULL)=(closed_at IS NULL))
);
CREATE UNIQUE INDEX td_free_unique ON td_free_times (container_id,lower(provider),category);

CREATE TABLE td_free_rates (
  policy_id text NOT NULL REFERENCES td_free_times,
  from_day integer NOT NULL CHECK(from_day>=1),
  rate numeric(18,4) NOT NULL CHECK(rate>=0),
  PRIMARY KEY(policy_id,from_day)
);
CREATE TABLE td_free_extensions (
  id text PRIMARY KEY, policy_id text NOT NULL REFERENCES td_free_times,
  last_free date NOT NULL, reason text NOT NULL, evidence text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Local dates drive both calendars. Working days are Mon-Fri, with contractual exceptions.
CREATE FUNCTION td_count_days(lo date,hi date,cal text,offdays date[],ondays date[])
RETURNS integer LANGUAGE sql IMMUTABLE STRICT AS $$
 SELECT CASE WHEN hi<lo THEN 0 WHEN cal='自然日' THEN hi-lo+1 ELSE
 ((hi-lo+1)/7)*5
 +(SELECT count(*) FROM generate_series(0,(hi-lo+1)%7-1) s WHERE extract(isodow FROM lo+s)<=5)
 -(SELECT count(*) FROM unnest(offdays) h WHERE h BETWEEN lo AND hi AND extract(isodow FROM h)<=5)
 +(SELECT count(*) FROM unnest(ondays) h WHERE h BETWEEN lo AND hi AND extract(isodow FROM h)>5)
 END::int
$$;

CREATE FUNCTION td_free_deadline(start_day date,incl boolean,days integer,cal text,offdays date[],ondays date[])
RETURNS date LANGUAGE plpgsql IMMUTABLE STRICT AS $$
DECLARE
  first_day date := start_day+(CASE WHEN incl THEN 0 ELSE 1 END);
  low_day date := first_day;
  high_day date := first_day+2*(days+cardinality(offdays))+7;
  middle_day date;
BEGIN
  IF days=0 THEN RETURN first_day-1; END IF;
  IF cal='自然日' THEN RETURN first_day+days-1; END IF;
  WHILE low_day<high_day LOOP
    middle_day := low_day+(high_day-low_day)/2;
    IF td_count_days(first_day,middle_day,cal,offdays,ondays)>=days THEN
      high_day := middle_day;
    ELSE
      low_day := middle_day+1;
    END IF;
  END LOOP;
  RETURN low_day;
END
$$;

CREATE VIEW td_free_time_state AS
WITH anchors AS (
 SELECT p.*,c.container_no,c.leg,c.loaded,c.load_evidence,c.batch_id,b.reference AS batch,c.picked_up,c.returned,c.pickup_evidence,c.return_evidence,
   (now() AT TIME ZONE p.zone)::date AS today,
   coalesce(p.anchor_date,(CASE WHEN p.anchor='重箱进港' THEN c.returned ELSE c.picked_up END AT TIME ZONE p.zone)::date) AS start_day,
   CASE WHEN c.leg='起运港' THEN CASE WHEN p.category='场外用箱' THEN c.returned ELSE c.loaded END
        WHEN p.category IN ('场内用箱','码头堆存') THEN c.picked_up ELSE c.returned END AS end_at
 FROM td_free_times p JOIN td_containers c ON c.id=p.container_id JOIN td_batches b ON b.id=c.batch_id
), windows AS (
 SELECT a.*,coalesce(override_date,td_free_deadline(start_day,start_included,free_days,free_calendar,holidays,extra_days)) AS last_free
 FROM anchors a
), days AS (
 SELECT w.*,
   td_count_days(last_free+1,coalesce((end_at AT TIME ZONE zone)::date-CASE WHEN end_included THEN 0 ELSE 1 END,today),charge_calendar,holidays,extra_days) AS charge_days
 FROM windows w
), estimates AS (
 SELECT d.*,CASE WHEN charge_days IS NULL THEN NULL ELSE (
   SELECT coalesce(sum(greatest(least(d.charge_days+1,coalesce(br.next_day,d.charge_days+1))-br.from_day,0)*br.rate),0)
   FROM (SELECT r.*,lead(r.from_day) OVER (ORDER BY r.from_day) AS next_day FROM td_free_rates r WHERE r.policy_id=d.id) br
 ) END AS estimated
 FROM days d
)
SELECT e.*,e.actual-e.estimated AS variance,
 CASE WHEN closed_at IS NOT NULL THEN '已结案' WHEN end_at IS NOT NULL THEN '待核账'
      WHEN last_free IS NULL THEN CASE WHEN anchor='重箱进港' THEN '待进港起算' ELSE '待提箱起算' END WHEN last_free<today THEN '已逾期'
      WHEN last_free<=today+3 THEN '即将到期' ELSE '免费期内' END AS state
FROM estimates e;
