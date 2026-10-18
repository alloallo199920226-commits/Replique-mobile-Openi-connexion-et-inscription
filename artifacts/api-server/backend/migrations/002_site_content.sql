ALTER TABLE op_resources DROP CONSTRAINT IF EXISTS op_resources_kind_check;
ALTER TABLE op_resources ADD CONSTRAINT op_resources_kind_check
  CHECK (kind IN ('products','channels','announcements','gifts','settings'));
