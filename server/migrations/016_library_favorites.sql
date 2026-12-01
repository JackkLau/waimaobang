ALTER TABLE team_articles ADD COLUMN source_checked_on date;

-- Stable article IDs survive revisions. Every article starts with revision one.
CREATE TABLE team_article_favorites (
    actor_id text NOT NULL,
    article_id text NOT NULL,
    first_revision integer NOT NULL DEFAULT 1 CHECK (first_revision = 1),
    PRIMARY KEY (actor_id, article_id),
    FOREIGN KEY (article_id, first_revision) REFERENCES team_articles(id, revision) ON DELETE CASCADE
);
