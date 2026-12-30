export const inboxSchema=[
 'CREATE TABLE IF NOT EXISTS otpmm.dispatches(token uuid PRIMARY KEY)',
 `CREATE TABLE IF NOT EXISTS otpmm.notifications(
 id bigserial PRIMARY KEY,staff boolean NOT NULL DEFAULT false,uid int REFERENCES otpmm.members,
 body text NOT NULL,created timestamptz NOT NULL DEFAULT now())`,
 'CREATE TABLE IF NOT EXISTS otpmm.notification_reads(uid int REFERENCES otpmm.members,notice bigint REFERENCES otpmm.notifications ON DELETE CASCADE,PRIMARY KEY(uid,notice))',
 'CREATE INDEX IF NOT EXISTS inbox_by_user ON otpmm.notifications(staff,uid,id DESC)',
 `CREATE TABLE IF NOT EXISTS otpmm.seen(uid int REFERENCES otpmm.members,staff boolean,latest bigint NOT NULL,PRIMARY KEY(uid,staff))`,
 `CREATE OR REPLACE FUNCTION otpmm.activity_notice() RETURNS trigger LANGUAGE plpgsql AS $fn$
 DECLARE msg text;
 BEGIN
  IF NEW.kind NOT IN ('order','deposit','ticket') THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND OLD.state IS NOT DISTINCT FROM NEW.state THEN RETURN NEW; END IF;
  IF NEW.kind='order' THEN
   IF NEW.state='buying' THEN RETURN NEW; END IF;
   msg:='Order #'||NEW.id||' · '||CASE NEW.state
    WHEN 'waiting' THEN 'Number assigned'
    WHEN 'received' THEN 'SMS received'
    WHEN 'completed' THEN 'Completed'
    WHEN 'refunded' THEN 'Refunded'
    WHEN 'banned' THEN 'Number rejected'
    WHEN 'review' THEN 'Needs review'
    ELSE initcap(NEW.state) END;
  ELSE
   msg:=initcap(NEW.kind)||' #'||NEW.id||' · '||NEW.state;
  END IF;
  IF NEW.amount>0 THEN msg:=msg||' · '||NEW.amount||' MMK'; END IF;
  INSERT INTO otpmm.notifications(staff,uid,body) VALUES(false,NEW.uid,msg),(true,NULL,msg);
  RETURN NEW;
 END; $fn$`,
 'DROP TRIGGER IF EXISTS activity_notice ON otpmm.activity',
 'CREATE TRIGGER activity_notice AFTER INSERT OR UPDATE OF state ON otpmm.activity FOR EACH ROW EXECUTE FUNCTION otpmm.activity_notice()',
 `CREATE OR REPLACE FUNCTION otpmm.reply_notice() RETURNS trigger LANGUAGE plpgsql AS $fn$
 BEGIN
  INSERT INTO otpmm.notifications(staff,uid,body)
  SELECT NOT NEW.staff,CASE WHEN NEW.staff THEN a.uid ELSE NULL END,'New reply · Ticket #'||a.id
  FROM otpmm.activity a WHERE a.id=NEW.record AND a.kind='ticket';
  RETURN NEW;
 END; $fn$`,
 'DROP TRIGGER IF EXISTS reply_notice ON otpmm.messages',
 'CREATE TRIGGER reply_notice AFTER INSERT ON otpmm.messages FOR EACH ROW EXECUTE FUNCTION otpmm.reply_notice()'
]
export async function unread(sql,uid,staff){
 const [row]=await sql`SELECT count(*) AS n FROM otpmm.notifications WHERE staff=${staff} AND (uid IS NULL OR uid=${uid})
 AND NOT EXISTS (SELECT 1 FROM otpmm.notification_reads r WHERE r.uid=${uid} AND r.notice=notifications.id) AND id>coalesce((SELECT latest FROM otpmm.seen WHERE uid=${uid} AND staff=${staff}),0)`
 return Number(row.n)
}
export function blocked(cfg,op){
 return Boolean(cfg.paused&&['deposit','order','saved'].includes(op))
}
