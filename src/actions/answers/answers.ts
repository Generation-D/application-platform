"use server";

import { SupabaseClient, User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";

import { Question } from "@/components/questions";
import { QuestionType } from "@/components/questiontypes/utils/questiontype_selector";
import { createLogger } from "@/logger/logger";

import { getSupabaseCookiesUtilClient } from "@/supabase-utils/cookiesUtilClient";
import { SAVE_FAILED_MESSAGE, throwIfSaveFailed } from "./saveErrors";
import {
  deleteImageUploadAnswer,
  deleteVideoUploadAnswer,
  deletePdfUploadAnswer,
} from "./deleteUpload";

const log = createLogger("actions/answers/answers");

const UNIQUE_VIOLATION = "23505";

export interface saveAnswerType {
  supabase: SupabaseClient;
  answerid: string;
  reqtype: string;
}

export interface Answer {
  answerid: string;
  questionid: string;
  applicationid: string;
  lastupdated: string;
  created: string;
}

export async function getCurrentUser(supabase: SupabaseClient) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) {
    log.error(JSON.stringify(userError));
    log.info("Redirecting to /login");
    redirect("/login");
  }
  return userData.user;
}

export async function getApplicationIdOfCurrentUser(
  supabase: SupabaseClient,
  user: User,
) {
  const { data: applicationData, error: applicationError } = await supabase
    .from("application_table")
    .select("applicationid")
    .eq("userid", user.id)
    .single();
  if (applicationError) {
    log.error(JSON.stringify(applicationError));
  }
  return applicationData?.applicationid;
}

export async function fetchAnswerId(
  supabase: SupabaseClient,
  user: User,
  applicationid: string,
  questionid: string,
) {
  const { data: answerData, error: answerError } = await supabase
    .from("answer_table")
    .select("answerid")
    .eq("questionid", questionid)
    .eq("applicationid", applicationid)
    .maybeSingle();
  throwIfSaveFailed(answerError, log);
  return answerData?.answerid ?? "";
}

export interface ExtendedAnswerType extends Answer {
  answervalue?: string | null;
}

export async function fetchAllAnswersOfApplication(
  applicationid?: string,
): Promise<ExtendedAnswerType[]> {
  const supabase = await getSupabaseCookiesUtilClient();
  const user = await getCurrentUser(supabase);
  if (!applicationid) {
    applicationid = await getApplicationIdOfCurrentUser(supabase, user);
  }
  const { data: answerData, error: answerError } = await supabase
    .from("answer_table")
    .select("*")
    .eq("applicationid", applicationid!);

  if (answerError) {
    if (answerError.code == "PGRST116") {
      log.error(JSON.stringify(answerError));
      throw answerError;
    }
    log.error(JSON.stringify(answerError));
  }
  const answerIds = answerData!.map((answer) => answer.answerid);
  const { data: answerConditionalData, error: answerConditionalError } =
    await supabase
      .from("conditional_answer_table")
      .select("*")
      .in("answerid", answerIds);

  if (answerConditionalError) {
    if (answerConditionalError.code == "PGRST116") {
      log.debug(JSON.stringify(answerConditionalError));
      return [];
    }
    log.debug(JSON.stringify(answerConditionalError));
  }

  return (
    answerData?.map((answer: ExtendedAnswerType) => {
      const conditionalAnswer = answerConditionalData?.find(
        (condAnswer) => condAnswer.answerid === answer.answerid,
      );
      answer.answervalue = conditionalAnswer?.selectedchoice;
      return answer;
    }) || []
  );
}

async function touchAnswer(supabase: SupabaseClient, answerid: string) {
  const { error } = await supabase
    .from("answer_table")
    .update({ lastupdated: new Date().toISOString() })
    .eq("answerid", answerid);
  throwIfSaveFailed(error, log);
}

export async function saveAnswer(questionid: string): Promise<saveAnswerType> {
  const supabase = await getSupabaseCookiesUtilClient();
  const user = await getCurrentUser(supabase);
  const applicationid = await getApplicationIdOfCurrentUser(supabase, user);
  if (!applicationid) {
    log.error(`No application found for user ${user.id}`);
    throw new Error(SAVE_FAILED_MESSAGE);
  }

  const existingAnswerId = await fetchAnswerId(
    supabase,
    user,
    applicationid,
    questionid,
  );
  if (existingAnswerId) {
    await touchAnswer(supabase, existingAnswerId);
    return { supabase, answerid: existingAnswerId, reqtype: "updated" };
  }

  const now = new Date().toISOString();
  const { data: inserted, error: insertError } = await supabase
    .from("answer_table")
    .insert({
      questionid: questionid,
      applicationid: applicationid,
      created: now,
      lastupdated: now,
    })
    .select("answerid")
    .single();

  // A concurrent save inserted the row between our read and insert.
  if (insertError?.code === UNIQUE_VIOLATION) {
    const answerid = await fetchAnswerId(
      supabase,
      user,
      applicationid,
      questionid,
    );
    if (!answerid) throw new Error(SAVE_FAILED_MESSAGE);
    await touchAnswer(supabase, answerid);
    return { supabase, answerid, reqtype: "updated" };
  }
  throwIfSaveFailed(insertError, log);
  return { supabase, answerid: inserted!.answerid, reqtype: "created" };
}

// necessary because we cannot return server objects (here: supabase) to the client
export async function saveAnswerClient(questionid: string) {
  const { answerid, reqtype } = await saveAnswer(questionid);
  return { answerid, reqtype };
}

export async function deleteAnswer(questionid: string) {
  const supabase = await getSupabaseCookiesUtilClient();
  const user = await getCurrentUser(supabase);
  const { data: application, error: applicationError } = await supabase
    .from("application_table")
    .select("applicationid")
    .eq("userid", user.id)
    .maybeSingle();
  throwIfSaveFailed(applicationError, log);
  if (!application) {
    return;
  }
  const { applicationid } = application;
  const answerid = await fetchAnswerId(
    supabase,
    user,
    applicationid,
    questionid,
  );
  if (answerid != "") {
    const { data: deletedAnswers, error: deleteAnswerError } = await supabase
      .from("answer_table")
      .delete()
      .eq("questionid", questionid)
      .eq("applicationid", applicationid)
      .select("answerid");
    throwIfSaveFailed(deleteAnswerError, log);
    // RLS filters a refused delete (e.g. after the deadline) without an error.
    if (!deletedAnswers?.length) {
      log.error(`Answer ${answerid} was not deleted`);
      throw new Error(SAVE_FAILED_MESSAGE);
    }
  }
}

export async function deleteAnswersOfQuestions(
  questions: Question[],
  applicationid: string,
) {
  for (const question of questions) {
    if (question.questiontype == QuestionType.ImageUpload) {
      await deleteImageUploadAnswer(question.questionid, applicationid);
    } else if (question.questiontype == QuestionType.VideoUpload) {
      await deleteVideoUploadAnswer(question.questionid, applicationid);
    } else if (question.questiontype == QuestionType.PDFUpload) {
      await deletePdfUploadAnswer(question.questionid, applicationid);
    } else {
      await deleteAnswer(question.questionid);
    }
  }
}
