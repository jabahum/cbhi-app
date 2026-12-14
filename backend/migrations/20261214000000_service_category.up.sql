ALTER TABLE service
    ADD COLUMN service_category varchar(30),
    ADD CONSTRAINT service_category_allowed
        CHECK (service_category IN (
            'CONSULTATION',
            'DRUG',
            'LAB',
            'IMAGING',
            'PROCEDURE',
            'VACCINATION',
            'ADMISSION',
            'OTHER'
        )),
    ADD CONSTRAINT service_type_allowed
        CHECK (service_type IN ('OPD', 'IPD', 'BOTH'))
        NOT VALID;
