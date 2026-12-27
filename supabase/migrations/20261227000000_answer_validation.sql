-- Applicants can write answer rows through the Data API directly, so the limits shown in the form are enforced here.
create function private.answer_fits_question()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  question_id uuid;
  answer jsonb := to_jsonb(new);
  parts text[];
  fits boolean;
begin
  select questionid into question_id from public.answer_table where answerid = new.answerid;

  fits := case tg_table_name
    when 'short_text_answer_table' then exists (
      select 1 from public.short_text_question_table q
      where q.questionid = question_id and char_length(answer ->> 'answertext') <= q.maxtextlength)
    when 'long_text_answer_table' then exists (
      select 1 from public.long_text_question_table q
      where q.questionid = question_id and char_length(answer ->> 'answertext') <= q.maxtextlength)
    when 'number_picker_answer_table' then exists (
      select 1 from public.number_picker_question_table q
      where q.questionid = question_id
        and (answer ->> 'pickednumber')::integer between q.minnumber and q.maxnumber)
    when 'date_picker_answer_table' then exists (
      select 1 from public.date_picker_question_table q
      where q.questionid = question_id
        and (answer ->> 'pickeddate')::date between q.mindate and q.maxdate)
    when 'datetime_picker_answer_table' then exists (
      select 1 from public.datetime_picker_question_table q
      where q.questionid = question_id
        and (answer ->> 'pickeddatetime')::timestamptz between q.mindatetime and q.maxdatetime)
    when 'checkbox_answer_table' then exists (
      select 1 from public.checkbox_question_table q where q.questionid = question_id)
    when 'conditional_answer_table' then exists (
      select 1 from public.conditional_question_choice_table c
      where c.questionid = question_id and c.choiceid::text = answer ->> 'selectedchoice')
    when 'multiple_choice_answer_table' then false
    when 'dropdown_answer_table' then false
    else exists (
      select 1 from public.question_table q
      where q.questionid = question_id
        and q.questiontype = case tg_table_name
          when 'image_upload_answer_table' then 'imageUpload'
          when 'pdf_upload_answer_table' then 'pdfUpload'
          when 'video_upload_answer_table' then 'videoUpload'
        end
        -- Reviewers' signed download URLs are built from this name.
        and coalesce(answer ->> 'imagename', answer ->> 'pdfname', answer ->> 'videoname')
          ~ '^[0-9A-Za-z!_.*''()-]+$'
        and char_length(coalesce(answer ->> 'imagename', answer ->> 'pdfname', answer ->> 'videoname')) <= 900)
  end;

  if tg_table_name = 'multiple_choice_answer_table' then
    parts := string_to_array(answer ->> 'selectedchoice', ', ');
    fits := exists (
      select 1 from public.multiple_choice_question_table q
      where q.questionid = question_id
        and cardinality(parts) <= q.maxanswers
        and cardinality(parts) = (
          select count(distinct c.choiceid) from public.multiple_choice_question_choice_table c
          where c.questionid = question_id and c.choiceid::text = any (parts)));
  elsif tg_table_name = 'dropdown_answer_table' then
    -- Single selects store the option text, multi selects the option ids.
    parts := string_to_array(answer ->> 'selectedoptions', ', ');
    fits := exists (
      select 1 from public.dropdown_question_option_table o
      where o.questionid = question_id and o.optiontext = answer ->> 'selectedoptions')
      or exists (
        select 1 from public.dropdown_question_table q
        where q.questionid = question_id
          and cardinality(parts) <= q.maxanswers
          and cardinality(parts) = (
            select count(distinct o.optionid) from public.dropdown_question_option_table o
            where o.questionid = question_id and o.optionid::text = any (parts)));
  end if;

  if not coalesce(fits, false) then
    raise exception 'Answer does not fit question %', question_id using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'short_text_answer_table', 'long_text_answer_table',
    'number_picker_answer_table', 'date_picker_answer_table',
    'datetime_picker_answer_table', 'image_upload_answer_table',
    'video_upload_answer_table', 'pdf_upload_answer_table',
    'checkbox_answer_table', 'multiple_choice_answer_table',
    'dropdown_answer_table', 'conditional_answer_table'
  ]
  loop
    execute format(
      'create trigger answer_fits_question before insert or update on public.%I
         for each row execute function private.answer_fits_question()', t);
  end loop;
end
$$;

-- The typed answer rows were checked against this question; moving the answer would bypass that.
create function private.answer_keeps_question()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.questionid <> old.questionid or new.applicationid <> old.applicationid then
    raise exception 'An answer cannot move to another question or application'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger answer_keeps_question
  before update on public.answer_table
  for each row execute function private.answer_keeps_question();

revoke execute on function private.answer_fits_question() from public, anon;
revoke execute on function private.answer_keeps_question() from public, anon;
