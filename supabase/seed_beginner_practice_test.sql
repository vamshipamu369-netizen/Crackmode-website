-- CrackMode: idempotent Beginner Government Jobs practice test seed.
-- Run this file once in Supabase SQL Editor. Safe to run again without
-- duplicating this test or its questions.

do $$
declare
  v_test_id uuid;
begin
  select id
    into v_test_id
  from public.practice_tests
  where title = 'Beginner Government Jobs Practice Test'
    and level = 'beginner'
  order by created_at
  limit 1;

  if v_test_id is null then
    insert into public.practice_tests
      (title, description, level, pass_percentage, total_marks, is_published)
    values
      (
        'Beginner Government Jobs Practice Test',
        'A 10-question introductory practice test covering Indian polity, general awareness, basic mathematics, reasoning, English and computer fundamentals.',
        'beginner',
        70,
        10,
        true
      )
    returning id into v_test_id;
  else
    update public.practice_tests
    set is_published = true,
        total_marks = 10,
        pass_percentage = 70,
        description = 'A 10-question introductory practice test covering Indian polity, general awareness, basic mathematics, reasoning, English and computer fundamentals.'
    where id = v_test_id;
  end if;

  if not exists (
    select 1 from public.test_questions where test_id = v_test_id
  ) then
    insert into public.test_questions
      (test_id, prompt, options, correct_option, points, position)
    values
      (
        v_test_id,
        'Which part of the Indian Constitution contains the Fundamental Rights?',
        '["Part I","Part II","Part III","Part IV"]'::jsonb,
        2, 1, 1
      ),
      (
        v_test_id,
        'What is 25% of 200?',
        '["25","40","50","75"]'::jsonb,
        2, 1, 2
      ),
      (
        v_test_id,
        'Choose the word that is opposite in meaning to “Ancient”.',
        '["Old","Modern","Historic","Traditional"]'::jsonb,
        1, 1, 3
      ),
      (
        v_test_id,
        'Find the next number in the series: 2, 4, 8, 16, __.',
        '["18","24","30","32"]'::jsonb,
        3, 1, 4
      ),
      (
        v_test_id,
        'Which institution conducts elections to the Lok Sabha in India?',
        '["Union Public Service Commission","Election Commission of India","Supreme Court of India","Finance Commission"]'::jsonb,
        1, 1, 5
      ),
      (
        v_test_id,
        'A person buys an item for ₹80 and sells it for ₹100. What is the profit?',
        '["₹10","₹15","₹20","₹25"]'::jsonb,
        2, 1, 6
      ),
      (
        v_test_id,
        'Which gas do plants mainly absorb from the atmosphere during photosynthesis?',
        '["Oxygen","Nitrogen","Carbon dioxide","Hydrogen"]'::jsonb,
        2, 1, 7
      ),
      (
        v_test_id,
        'If all roses are flowers, which statement must be true?',
        '["All flowers are roses","Some roses are not flowers","All roses are flowers","No roses are flowers"]'::jsonb,
        2, 1, 8
      ),
      (
        v_test_id,
        'Which keyboard shortcut is commonly used to copy selected text on a Windows computer?',
        '["Ctrl + X","Ctrl + C","Ctrl + V","Ctrl + Z"]'::jsonb,
        1, 1, 9
      ),
      (
        v_test_id,
        'Choose the grammatically correct sentence.',
        '["She go to school every day.","She going to school every day.","She goes to school every day.","She gone to school every day."]'::jsonb,
        2, 1, 10
      );
  end if;
end
$$;
