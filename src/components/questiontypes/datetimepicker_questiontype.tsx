"use client";
import React, { useCallback, useEffect, useState } from "react";

import {
  fetchDateTimePickerAnswer,
  saveDateTimePickerAnswer,
} from "@/actions/answers/dateTimePicker";
import { createLogger } from "@/logger/logger";
import { UpdateAnswer } from "@/store/slices/answerSlice";
import { useAppDispatch, useAppSelector } from "@/store/store";
import {
  isSameWallClock,
  preferredTimeZoneToISO,
  setToPrefferedTimeZone,
} from "@/utils/helpers";

import QuestionTypes, { DefaultQuestionTypeProps } from "./questiontypes";
import { AwaitingChild } from "../layout/awaiting";
import { createOptimisticSave } from "@/utils/saveFeedback";

const log = createLogger(
  "components/questiontypes/datetimepicker_questiontype",
);

export interface DatetimePickerQuestionTypeExtraProps {
  answerid: string | null;
  mindatetime: Date;
  maxdatetime: Date;
}

export type DatetimePickerQuestionTypeProps =
  DatetimePickerQuestionTypeExtraProps & DefaultQuestionTypeProps;

const DatetimePickerQuestionType: React.FC<DatetimePickerQuestionTypeProps> = ({
  phasename,
  questionid,
  mandatory,
  questiontext,
  questionnote,
  questionorder,
  iseditable,
  mindatetime,
  maxdatetime,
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
  const [optimisticSave] = useState(() => createOptimisticSave(""));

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
        const savedAnswer = await fetchDateTimePickerAnswer(
          questionid,
          applicationid,
        );
        const savedDateTime = setToPrefferedTimeZone(
          savedAnswer.pickeddatetime,
        );
        optimisticSave.setSaved(savedDateTime);
        updateAnswerState(savedDateTime, savedAnswer.answerid);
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
    optimisticSave,
  ]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!iseditable) {
      return;
    }
    updateAnswerState(event.target.value);
  };

  const saveDateTime = (displayValue: string, storedValue: string) =>
    optimisticSave.save(displayValue, updateAnswerState, () =>
      saveDateTimePickerAnswer(storedValue, questionid),
    );

  const handleBlur = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (
      !iseditable ||
      isSameWallClock(event.target.value, optimisticSave.getCurrent())
    ) {
      return;
    }
    if (event.target.value == "") {
      await saveDateTime("", "");
      return;
    }
    const selectedISO = preferredTimeZoneToISO(event.target.value);
    if (selectedISO === null) {
      updateAnswerState(optimisticSave.getCurrent());
      alert(
        "Diese Uhrzeit gibt es wegen der Zeitumstellung nicht. Bitte wähle eine andere Uhrzeit.",
      );
      return;
    }
    const selectedDate = new Date(selectedISO);
    const minDateTime = mindatetime ? new Date(mindatetime) : null;
    const maxDateTime = maxdatetime ? new Date(maxdatetime) : null;
    if (
      (minDateTime === null || selectedDate >= minDateTime) &&
      (maxDateTime === null || selectedDate <= maxDateTime)
    ) {
      await saveDateTime(event.target.value, selectedISO);
    } else {
      await saveDateTime("", "");
      alert(
        `Dein ausgewählter Zeitpunkt ${selectedDate.toDateString()} liegt nicht zwischen ${mindatetime} und ${maxdatetime}`,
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
        <input
          type="datetime-local"
          disabled={!iseditable}
          aria-disabled={!iseditable}
          id={questionid}
          name={questionid}
          required={mandatory}
          className="shadow-sm focus:ring-indigo-500 focus:border-indigo-500 block w-full sm:text-sm border-gray-300 rounded-md"
          onBlur={(event) => handleBlur(event)}
          onChange={handleChange}
          value={answer}
        />
      </AwaitingChild>
    </QuestionTypes>
  );
};

export default DatetimePickerQuestionType;
