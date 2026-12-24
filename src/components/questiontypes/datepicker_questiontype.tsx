"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";

import {
  fetchDatePickerAnswer,
  saveDatePickerAnswer,
} from "@/actions/answers/datePicker";
import { createLogger } from "@/logger/logger";
import { UpdateAnswer } from "@/store/slices/answerSlice";
import { useAppDispatch, useAppSelector } from "@/store/store";

import QuestionTypes, { DefaultQuestionTypeProps } from "./questiontypes";
import { AwaitingChild } from "../layout/awaiting";
import { withSaveFeedback } from "@/utils/saveFeedback";

const log = createLogger("components/questiontypes/datepicker_questiontype");

export interface DatePickerQuestionTypeExtraProps {
  answerid: string | null;
  mindate: Date | null;
  maxdate: Date | null;
}

export type DatePickerQuestionTypeProps = DatePickerQuestionTypeExtraProps &
  DefaultQuestionTypeProps;

const DatePickerQuestionType: React.FC<DatePickerQuestionTypeProps> = ({
  phasename,
  questionid,
  mandatory,
  questiontext,
  questionnote,
  questionorder,
  iseditable,
  mindate,
  maxdate,
  selectedSection,
  selectedCondChoice,
  questionsuborder,
  applicationid,
}) => {
  const dispatch = useAppDispatch();

  const answer = useAppSelector<string>(
    (state) => (state.answerReducer[questionid]?.answervalue as string) || "",
  );
  const [isLoading, setIsLoading] = useState(true);
  const savedDate = useRef("");

  const updateAnswerState = useCallback(
    (answervalue: string, answerid?: string) => {
      dispatch(
        UpdateAnswer({
          questionid: questionid,
          answervalue: answervalue,
          answerid: answerid || "",
        }),
      );
    },
    [dispatch, questionid],
  );

  useEffect(() => {
    async function loadAnswer() {
      setIsLoading(true);
      try {
        const savedAnswer = await fetchDatePickerAnswer(
          questionid,
          applicationid,
        );
        savedDate.current = savedAnswer.pickeddate;
        updateAnswerState(savedAnswer.pickeddate, savedAnswer.answerid);
      } catch (error) {
        log.error(JSON.stringify(error));
      } finally {
        setIsLoading(false);
      }
    }
    loadAnswer();
  }, [
    questionid,
    selectedSection,
    selectedCondChoice,
    applicationid,
    updateAnswerState,
  ]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!iseditable) {
      return;
    }
    updateAnswerState(event.target.value);
  };

  const saveDate = async (value: string) => {
    if (await withSaveFeedback(saveDatePickerAnswer(value, questionid))) {
      savedDate.current = value;
    } else {
      updateAnswerState(savedDate.current);
    }
  };

  const handleBlur = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!iseditable) {
      return;
    }
    if (event.target.value == "") {
      updateAnswerState("");
      await saveDate("");
      return;
    }
    const selectedDate = new Date(event.target.value);
    const minDate = mindate ? new Date(mindate) : null;
    const maxDate = maxdate ? new Date(maxdate) : null;
    if (
      (minDate === null || selectedDate >= minDate) &&
      (maxDate === null || selectedDate <= maxDate)
    ) {
      await saveDate(event.target.value);
    } else {
      updateAnswerState("");
      await saveDate("");
      alert(
        `Dein ausgewähltes Datum ${selectedDate.toDateString()} liegt nicht zwischen ${mindate} und ${maxdate}`,
      );
    }
  };

  return (
    <QuestionTypes
      applicationid={applicationid}
      phasename={phasename}
      questionid={questionid}
      mandatory={mandatory}
      questiontext={questiontext}
      questionnote={questionnote}
      questionorder={questionorder}
      iseditable={iseditable}
      questionsuborder={questionsuborder}
    >
      <AwaitingChild isLoading={isLoading}>
        <div className="mt-1">
          <input
            type="date"
            disabled={!iseditable}
            aria-disabled={!iseditable}
            id={questionid}
            name={questionid}
            required={mandatory}
            className="shadow-sm focus:ring-indigo-500 focus:border-indigo-500 block w-full sm:text-sm border-gray-300 rounded-md"
            onBlur={(e) => handleBlur(e)}
            onChange={handleChange}
            value={answer}
          />
        </div>
      </AwaitingChild>
    </QuestionTypes>
  );
};

export default DatePickerQuestionType;
