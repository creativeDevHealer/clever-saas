-- When the user first saw the guided dashboard product tour
-- ("היכרות קצרה עם Clever"). Set the moment the tour auto-starts, so it is
-- shown exactly once per user regardless of device / browser storage. NULL
-- means the tour has never been shown. The Help icon can still replay it.
ALTER TABLE "User" ADD COLUMN "productTourSeenAt" TIMESTAMP(3);
