CREATE TABLE "trip_status_history" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "trip_status_history_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"trip_id" uuid NOT NULL,
	"from_status" "trip_status",
	"to_status" "trip_status" NOT NULL,
	"changed_by" text,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trip_status_history_changes_status" CHECK ("trip_status_history"."from_status" is distinct from "trip_status_history"."to_status")
);
--> statement-breakpoint
ALTER TABLE "trip_status_history" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "trips" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "trips" ADD COLUMN "deleted_by" text;--> statement-breakpoint
ALTER TABLE "trip_status_history" ADD CONSTRAINT "trip_status_history_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_status_history" ADD CONSTRAINT "trip_status_history_changed_by_user_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "trip_status_history_trip_idx" ON "trip_status_history" USING btree ("trip_id","id");--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "trips_route_idx" ON "trips" USING btree ("route");--> statement-breakpoint
CREATE INDEX "trips_deleted_at_idx" ON "trips" USING btree ("deleted_at");--> statement-breakpoint
-- Hand-written below (Drizzle cannot express triggers or data backfills).
-- Backstop for lib/trips/transitions.ts: reject a disallowed status change even
-- if something other than the API updates the table. Keep the two in sync.
CREATE FUNCTION "trips_enforce_status_transition"() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
    (OLD.status = 'scheduled' AND NEW.status IN ('completed', 'cancelled'))
    OR (OLD.status = 'cancelled' AND NEW.status = 'scheduled')
  ) THEN
    RAISE EXCEPTION 'Trip status cannot change from % to %', OLD.status, NEW.status
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "trips_status_transition"
  BEFORE UPDATE OF "status" ON "trips"
  FOR EACH ROW EXECUTE FUNCTION "trips_enforce_status_transition"();--> statement-breakpoint
-- Existing trips get their creation entry so every trip has a history.
INSERT INTO "trip_status_history" ("trip_id", "from_status", "to_status", "changed_by", "changed_at")
SELECT "id", NULL, "status", "created_by", "created_at" FROM "trips";
