begin;
select plan(26);

create function pg_temp.applicant() returns uuid language sql immutable as $$ select 'a1000000-0000-0000-0000-00000000000a'::uuid $$;
create function pg_temp.application() returns uuid language sql immutable as $$ select 'b1000000-0000-0000-0000-00000000000a'::uuid $$;
create function pg_temp.phase() returns uuid language sql immutable as $$ select 'c2000000-0000-0000-0000-000000000001'::uuid $$;
create function pg_temp.q(n int) returns uuid language sql immutable as $$ select ('c3000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.a(n int) returns uuid language sql immutable as $$ select ('d3000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.choice(n int) returns uuid language sql immutable as $$ select ('e3000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.check_violation() returns text language sql immutable as $$ select '23514' $$;

insert into auth.users (id, email, raw_app_meta_data)
values (pg_temp.applicant(), 'validation@matrix.invalid', '{"provider":"email"}');
insert into public.application_table (applicationid, userid) values (pg_temp.application(), pg_temp.applicant());
insert into public.phase_table (phaseid, phasename, phaselabel, phaseorder, startdate, enddate, sectionsenabled)
values (pg_temp.phase(), 'validation', 'Validation', 950, now() - interval '1 day', now() + interval '1 day', false);

insert into public.question_table (questionid, questiontype, questionorder, phaseid, mandatory, questiontext)
select pg_temp.q(n), t, n, pg_temp.phase(), false, t
from (values (1, 'shortText'), (2, 'longText'), (3, 'numberPicker'), (4, 'datePicker'),
             (5, 'datetimePicker'), (6, 'multipleChoice'), (7, 'dropdown'), (8, 'conditional'),
             (9, 'imageUpload'), (10, 'checkBox')) as v(n, t);
insert into public.short_text_question_table (questionid, maxtextlength) values (pg_temp.q(1), 5);
insert into public.long_text_question_table (questionid, maxtextlength) values (pg_temp.q(2), 10);
insert into public.number_picker_question_table (questionid, minnumber, maxnumber) values (pg_temp.q(3), 1, 10);
insert into public.date_picker_question_table (questionid, mindate, maxdate) values (pg_temp.q(4), '2026-01-01', '2026-12-31');
insert into public.datetime_picker_question_table (questionid, mindatetime, maxdatetime)
values (pg_temp.q(5), '2026-01-01 00:00+00', '2026-01-31 00:00+00');
insert into public.multiple_choice_question_table (questionid, minanswers, maxanswers, userinput) values (pg_temp.q(6), 0, 2, false);
insert into public.multiple_choice_question_choice_table (choiceid, questionid, choicetext)
values (pg_temp.choice(1), pg_temp.q(6), 'A'), (pg_temp.choice(2), pg_temp.q(6), 'B'), (pg_temp.choice(3), pg_temp.q(6), 'C');
insert into public.dropdown_question_table (questionid, minanswers, maxanswers, userinput) values (pg_temp.q(7), 0, 2, false);
insert into public.dropdown_question_option_table (optionid, questionid, optiontext)
values (pg_temp.choice(4), pg_temp.q(7), 'Berlin, Mitte'), (pg_temp.choice(5), pg_temp.q(7), 'Hamburg'), (pg_temp.choice(6), pg_temp.q(7), 'Köln');
insert into public.conditional_question_table (questionid) values (pg_temp.q(8));
insert into public.conditional_question_choice_table (choiceid, questionid, choicevalue) values (pg_temp.choice(7), pg_temp.q(8), 'Ja');
insert into public.image_upload_question_table (questionid, maxfilesizeinmb) values (pg_temp.q(9), 5);
insert into public.checkbox_question_table (questionid) values (pg_temp.q(10));

insert into public.answer_table (answerid, questionid, applicationid)
select pg_temp.a(n), pg_temp.q(n), pg_temp.application() from generate_series(1, 10) as n;

select set_config('role', 'authenticated', true),
       set_config('request.jwt.claims', json_build_object('sub', pg_temp.applicant(), 'role', 'authenticated')::text, true);

select lives_ok($$ insert into public.short_text_answer_table values (pg_temp.a(1), 'abcde') $$, 'short text: up to the limit');
select throws_ok($$ update public.short_text_answer_table set answertext = 'abcdef' where answerid = pg_temp.a(1) $$,
  pg_temp.check_violation(), null, 'short text: over the limit is rejected on update');
select throws_ok($$ insert into public.long_text_answer_table values (pg_temp.a(2), repeat('x', 11)) $$,
  pg_temp.check_violation(), null, 'long text: over the limit');
select lives_ok($$ insert into public.number_picker_answer_table values (pg_temp.a(3), 10) $$, 'number: at the maximum');
select throws_ok($$ update public.number_picker_answer_table set pickednumber = 11 where answerid = pg_temp.a(3) $$,
  pg_temp.check_violation(), null, 'number: above the maximum');
select throws_ok($$ insert into public.date_picker_answer_table values (pg_temp.a(4), '2027-01-01') $$,
  pg_temp.check_violation(), null, 'date: after the maximum');
select lives_ok($$ insert into public.date_picker_answer_table values (pg_temp.a(4), '2026-06-01') $$, 'date: in range');
select throws_ok($$ insert into public.datetime_picker_answer_table values (pg_temp.a(5), '2025-12-31 23:00+00') $$,
  pg_temp.check_violation(), null, 'datetime: before the minimum');
select lives_ok($$ insert into public.datetime_picker_answer_table values (pg_temp.a(5), '2026-01-31 00:30+01') $$,
  'datetime: compared as instants, not local times');
select lives_ok($$ insert into public.multiple_choice_answer_table values (pg_temp.a(6), pg_temp.choice(1) || ', ' || pg_temp.choice(2)) $$,
  'multiple choice: two own choices');
select throws_ok($$ update public.multiple_choice_answer_table set selectedchoice = pg_temp.choice(1) || ', ' || pg_temp.choice(2) || ', ' || pg_temp.choice(3) where answerid = pg_temp.a(6) $$,
  pg_temp.check_violation(), null, 'multiple choice: more than the maximum');
select throws_ok($$ update public.multiple_choice_answer_table set selectedchoice = pg_temp.choice(1) || ', ' || pg_temp.choice(1) where answerid = pg_temp.a(6) $$,
  pg_temp.check_violation(), null, 'multiple choice: duplicates');
select throws_ok($$ update public.multiple_choice_answer_table set selectedchoice = pg_temp.choice(4)::text where answerid = pg_temp.a(6) $$,
  pg_temp.check_violation(), null, 'multiple choice: choice of another question');
select throws_ok($$ update public.multiple_choice_answer_table set selectedchoice = 'free text' where answerid = pg_temp.a(6) $$,
  pg_temp.check_violation(), null, 'multiple choice: free text');
select lives_ok($$ insert into public.dropdown_answer_table values (pg_temp.a(7), 'Berlin, Mitte') $$,
  'dropdown: single select stores the option text, even with a comma');
select lives_ok($$ update public.dropdown_answer_table set selectedoptions = pg_temp.choice(5) || ', ' || pg_temp.choice(6) where answerid = pg_temp.a(7) $$,
  'dropdown: multi select stores option ids');
select throws_ok($$ update public.dropdown_answer_table set selectedoptions = 'München' where answerid = pg_temp.a(7) $$,
  pg_temp.check_violation(), null, 'dropdown: unknown option');
select throws_ok($$ insert into public.conditional_answer_table values (pg_temp.a(8), pg_temp.choice(1)::text) $$,
  pg_temp.check_violation(), null, 'conditional: choice of another question');
select lives_ok($$ insert into public.conditional_answer_table values (pg_temp.a(8), pg_temp.choice(7)::text) $$, 'conditional: own choice');
select lives_ok($$ insert into public.image_upload_answer_table values (pg_temp.a(9), 'Lebenslauf_2026.png') $$, 'upload: sanitized name');
select throws_ok($$ update public.image_upload_answer_table set imagename = '../other.png' where answerid = pg_temp.a(9) $$,
  pg_temp.check_violation(), null, 'upload: path characters');
select throws_ok($$ insert into public.pdf_upload_answer_table values (pg_temp.a(1), 'cv.pdf') $$,
  pg_temp.check_violation(), null, 'upload: answer to a question of another type');
select lives_ok($$ insert into public.checkbox_answer_table values (pg_temp.a(10), true) $$, 'checkbox: own question');
select throws_ok($$ insert into public.checkbox_answer_table values (pg_temp.a(9), true) $$,
  pg_temp.check_violation(), null, 'checkbox: answer to a question of another type');
select throws_ok($$ update public.answer_table set questionid = pg_temp.q(2) where answerid = pg_temp.a(1) $$,
  pg_temp.check_violation(), null, 'answer: cannot move to another question');
select lives_ok($$ update public.answer_table set lastupdated = now() where answerid = pg_temp.a(1) $$,
  'answer: other columns can still change');

reset role;
select * from finish();
rollback;
