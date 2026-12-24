"use client";
import React, { useCallback, useEffect, useState } from "react";

import {
  fetchCheckBoxAnswer,
  saveCheckBoxAnswer,
} from "@/actions/answers/checkBox";
import { createLogger } from "@/logger/logger";
import { UpdateAnswer } from "@/store/slices/answerSlice";
import { useAppDispatch, useAppSelector } from "@/store/store";

import { DefaultQuestionTypeProps } from "./questiontypes";
import { AwaitingChild } from "../layout/awaiting";
import { createOptimisticSave } from "@/utils/saveFeedback";

const log = createLogger("components/questiontypes/checkbox_questiontype");

export interface CheckBoxQuestionTypeExtraProps {
  answerid: string | null;
}

export type CheckBoxQuestionTypeProps = CheckBoxQuestionTypeExtraProps &
  DefaultQuestionTypeProps;

const CheckBoxQuestionType: React.FC<CheckBoxQuestionTypeProps> = ({
  questionid,
  mandatory,
  questiontext,
  questionnote,
  questionorder,
  iseditable,
  selectedSection,
  selectedCondChoice,
  questionsuborder,
  applicationid,
}) => {
  const dispatch = useAppDispatch();

  const answer = useAppSelector(
    (state) => state.answerReducer[questionid]?.answervalue || false,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [optimisticSave] = useState(() => createOptimisticSave(false));

  const updateAnswerState = useCallback(
    (answer: boolean, answerid?: string) => {
      dispatch(
        UpdateAnswer({
          questionid: questionid,
          answervalue: answer,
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
        const savedAnswer = await fetchCheckBoxAnswer(
          questionid,
          applicationid,
        );
        optimisticSave.setSaved(savedAnswer.checked);
        updateAnswerState(savedAnswer.checked, savedAnswer.answerid);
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

  const handleChange = () => {
    if (!iseditable) {
      return;
    }
    const newAnswer = !answer;
    void optimisticSave.save(newAnswer, updateAnswerState, () =>
      saveCheckBoxAnswer(newAnswer, questionid),
    );
  };

  return (
    <div className="mb-4" key={questionid}>
      <label
        htmlFor={questionid}
        className="block font-semibold text-secondary py-3"
      >
        <h4 className="py-1 text-base">
          {questionsuborder
            ? `${questionorder}${questionsuborder})`
            : `${questionorder}. `}
          <AwaitingChild isLoading={isLoading}>
            <input
              id={questionid}
              name={questionid}
              disabled={!iseditable}
              aria-disabled={!iseditable}
              type="checkbox"
              checked={answer as boolean}
              onChange={handleChange}
              className={`w-5 h-4 text-secondary bg-gray-100 border-gray-300 rounded focus:ring-secondary focus:ring-2 ${
                iseditable ? "cursor-pointer" : "cursor-not-allowed"
              }`}
            />
          </AwaitingChild>
          {mandatory && <span className="text-red-500">*</span>}
          <span
            className="break-after-avoid"
            dangerouslySetInnerHTML={{ __html: questiontext }}
          ></span>
        </h4>
        {questionnote && (
          <p className="italic text-gray-500 text-sm">{questionnote}</p>
        )}
      </label>
    </div>
  );
};

export default CheckBoxQuestionType;
