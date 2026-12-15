ALTER TABLE service
    DROP CONSTRAINT service_type_allowed,
    DROP CONSTRAINT service_category_allowed,
    DROP COLUMN service_category;
