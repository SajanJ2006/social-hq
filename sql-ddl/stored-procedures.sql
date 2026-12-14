-- LEGACY PROCEDURES: retained as historical SQL, not used by the current API.
-- SACHIT (2026-12-13): promoter/overview API reads now use analytics_service.py
-- and the canonical attendance projection shared with Check-in. These older
-- procedures do NOT implement the approved cancellation/unknown-party-size rules.
-- Do not use their results for the connected UI or reinstall them as an upgrade.
-- No stored-procedure installation or schema migration is needed for this slice.

DELIMITER //

CREATE PROCEDURE GetOverviewAnalytics()
BEGIN
    SELECT
        (SELECT COUNT(*) FROM GUEST) AS total_guests,
        (SELECT COUNT(*) FROM PROMOTER) AS total_promoters,
        (SELECT COUNT(*) FROM VENUE) AS total_venues,
        (SELECT COUNT(*) FROM `EVENT`) AS total_events,
        (SELECT COUNT(*) FROM GUESTLIST) AS total_registrations,
        (SELECT COUNT(*) FROM ATTENDANCE) AS total_check_ins,
        (SELECT COUNT(*) FROM CONVERSION) AS total_arrivals;
END //

DELIMITER ;

DELIMITER //

CREATE PROCEDURE GetPromoterAnalytics()
BEGIN
    SELECT
        P.Promoter_id AS promoter_id,
        P.Alias AS alias,
        COUNT(DISTINCT GL.Entry_id) AS registrations,
        COUNT(DISTINCT C.Entry_id) AS arrivals,
        CASE
            WHEN COUNT(DISTINCT GL.Entry_id) = 0 THEN 0
            ELSE ROUND(
                COUNT(DISTINCT C.Entry_id) /
                COUNT(DISTINCT GL.Entry_id) * 100,
                2
            )
        END AS conversion_rate
    FROM PROMOTER P
    LEFT JOIN GUESTLIST GL
        ON P.Promoter_id = GL.Promoter_id
    LEFT JOIN CONVERSION C
        ON GL.Entry_id = C.Entry_id
    GROUP BY P.Promoter_id, P.Alias;
END //

DELIMITER ;

DELIMITER //

CREATE PROCEDURE GetIndividualPromoterAnalytics(
    IN input_promoter_id INT
)
BEGIN
    SELECT
        P.Promoter_id AS promoter_id,
        P.Alias AS alias,
        COUNT(DISTINCT GL.Entry_id) AS registrations,
        COUNT(DISTINCT C.Entry_id) AS arrivals,
        CASE
            WHEN COUNT(DISTINCT GL.Entry_id) = 0 THEN 0
            ELSE ROUND(
                COUNT(DISTINCT C.Entry_id) /
                COUNT(DISTINCT GL.Entry_id) * 100,
                2
            )
        END AS conversion_rate
    FROM PROMOTER P
    LEFT JOIN GUESTLIST GL
        ON P.Promoter_id = GL.Promoter_id
    LEFT JOIN CONVERSION C
        ON GL.Entry_id = C.Entry_id
    WHERE P.Promoter_id = input_promoter_id
    GROUP BY P.Promoter_id, P.Alias;
END //

DELIMITER ;