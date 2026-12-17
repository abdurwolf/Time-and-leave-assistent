--
-- PostgreSQL database dump
--

\restrict ONgTwhTr2L4xXDl12rqY5eW87bMbH4WPsEZaXVjbCLNz7mwLl3GwTcCyeay6zXT

-- Dumped from database version 19.0
-- Dumped by pg_dump version 19.0

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: public_holidays; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (1, '2026-01-03', 'Duruthu Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (2, '2026-01-15', 'Tamil Thai Pongal Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (3, '2026-02-01', 'Nawam Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (4, '2026-02-04', 'Independence Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (5, '2026-02-15', 'Maha Sivarathri Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (6, '2026-03-02', 'Medin Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (7, '2026-03-21', 'Ramazan Festival Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (8, '2026-04-01', 'Bak Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (9, '2026-04-03', 'Good Friday', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (10, '2026-04-13', 'Day Prior to Sinhala and Tamil New Year', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (11, '2026-04-14', 'Sinhala and Tamil New Year Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (12, '2026-05-01', 'Vesak Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (13, '2026-05-01', 'May Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (14, '2026-05-02', 'Day Following Vesak Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (15, '2026-05-28', 'Hadji Festival Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (16, '2026-05-30', 'Adhi Poson Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (17, '2026-06-29', 'Poson Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (18, '2026-07-29', 'Esala Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (19, '2026-08-26', 'Milad-Un-Nabi', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (20, '2026-08-27', 'Nikini Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (21, '2026-09-26', 'Binara Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (22, '2026-10-25', 'Vap Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (23, '2026-11-08', 'Deepavali Festival Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (24, '2026-11-24', 'Il Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (25, '2026-12-23', 'Unduvap Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (26, '2026-12-25', 'Christmas Day', 'Sri Lanka');


--
-- Name: public_holidays_holiday_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.public_holidays_holiday_id_seq', 26, true);


--
-- PostgreSQL database dump complete
--

\unrestrict ONgTwhTr2L4xXDl12rqY5eW87bMbH4WPsEZaXVjbCLNz7mwLl3GwTcCyeay6zXT