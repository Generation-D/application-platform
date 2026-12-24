"use client";

import React, { useCallback, useEffect, useState } from "react";

import Image from "next/image";

import { createLogger } from "@/logger/logger";
import { UpdateAnswer } from "@/store/slices/answerSlice";
import { useAppDispatch, useAppSelector } from "@/store/store";
import { storageSaveName } from "@/utils/helpers";
import {
  downloadApplicationFile,
  fetchUploadAnswer,
  saveUploadAnswer,
} from "@/utils/uploadHelpers";

import QuestionTypes, { DefaultQuestionTypeProps } from "./questiontypes";
import { AwaitingChild } from "../layout/awaiting";
import { SubmitButton } from "../submitButton";
import { deleteImageUploadAnswer } from "@/actions/answers/deleteUpload";
import { alertSaveFailed, withSaveFeedback } from "@/utils/saveFeedback";

const log = createLogger("components/questiontypes/imageupload_questiontype");

export interface ImageUploadQuestionTypeExtraProps {
  answerid: string | null;
  maxfilesizeinmb: number;
}

export type ImageUploadQuestionTypeProps = ImageUploadQuestionTypeExtraProps &
  DefaultQuestionTypeProps;

export interface ImageAnswerResponse {
  userid: string;
  answerid: string;
  imagename: string;
}

export async function saveImageUploadAnswer(
  questionid: string,
  formData: FormData,
  maxfilesizeinmb: number,
) {
  return saveUploadAnswer(questionid, formData, {
    table: "image_upload_answer_table",
    fileName: "imagename",
    bucketPrefix: "image",
    validTypes: ["image/png", "image/jpeg"],
    maxfilesizeinmb,
    storageSaveName,
  });
}

export async function fetchImageUploadAnswer(
  questionid: string,
  applicationid: string,
) {
  return fetchUploadAnswer(questionid, applicationid, {
    rpcName: "fetch_image_upload_answer_table",
    fileName: "imagename",
  });
}

const ImageUploadQuestionType: React.FC<ImageUploadQuestionTypeProps> = ({
  phasename,
  questionid,
  mandatory,
  questiontext,
  questionnote,
  questionorder,
  iseditable,
  maxfilesizeinmb,
  selectedSection,
  selectedCondChoice,
  questionsuborder,
  applicationid,
}) => {
  const dispatch = useAppDispatch();

  const answer = useAppSelector<string>(
    (state) => (state.answerReducer[questionid]?.answervalue as string) || "",
  );
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [tempAnswer, setTempAnswer] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [wasUploaded, setWasUploaded] = useState(false);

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

  const validImgTypes = ["image/png", "image/jpeg"];
  useEffect(() => {
    async function loadAnswer() {
      setIsLoading(true);
      const fileInput = document.getElementById(questionid) as HTMLInputElement;
      if (fileInput && fileInput.value == "") {
        setTempAnswer("");
      }
      try {
        const savedAnswer = await fetchImageUploadAnswer(
          questionid,
          applicationid,
        );
        if (savedAnswer && savedAnswer.imagename != "") {
          const file = await downloadApplicationFile(
            applicationid,
            questionid,
            "image",
          );
          const url = URL.createObjectURL(file);
          updateAnswerState(url || "");
          setWasUploaded(true);
        } else {
          updateAnswerState("");
        }
        setTempAnswer("");
      } catch (error) {
        log.info(error);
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

  function set_image_for_upload(file: File) {
    if (!iseditable) {
      return;
    }
    const fileSizeInMB = file.size / 1024 / 1024;
    if (!validImgTypes.includes(file.type)) {
      alert(
        `Es sind nur die folgenden Dateitypen erlaubt: ${validImgTypes.join(
          ", ",
        )}!`,
      );
      return;
    }
    if (fileSizeInMB > maxfilesizeinmb) {
      alert(`Die Bilddatei darf maximal ${maxfilesizeinmb} MB groß sein!`);
      return;
    }
    setUploadedFile(file);
    setTempAnswer(URL.createObjectURL(file));
    setWasUploaded(false);
  }
  const handleUploadChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!iseditable) {
      return;
    }
    if (event.target.files) {
      const file = event.target.files[0];
      set_image_for_upload(file);
    }
  };

  const handleDeleteOnClick = async () => {
    if (!iseditable) {
      return;
    }
    if (
      !(await withSaveFeedback(
        deleteImageUploadAnswer(questionid, applicationid),
      ))
    ) {
      return;
    }
    setTempAnswer("");
    setUploadedFile(null);
    updateAnswerState("");
    setWasUploaded(false);
    const fileInput = document.getElementById(questionid) as HTMLInputElement;
    if (fileInput) {
      fileInput.value = "";
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!iseditable) {
      return;
    }
    const formData = new FormData();
    formData.append(questionid, uploadedFile!);
    setIsLoading(true);
    try {
      await saveImageUploadAnswer(questionid, formData, maxfilesizeinmb);
    } catch (error) {
      log.error(JSON.stringify(error));
      alertSaveFailed(error);
      setIsLoading(false);
      return;
    }
    updateAnswerState(tempAnswer);
    setTempAnswer("");
    setUploadedFile(null);
    setWasUploaded(true);
    setIsLoading(false);
  };

  const handleDragOver = (event: React.DragEvent<HTMLLabelElement>) => {
    if (!iseditable) {
      return;
    }
    event.preventDefault();
  };

  const handleDrop = (event: React.DragEvent<HTMLLabelElement>) => {
    if (!iseditable) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer.files && event.dataTransfer.files[0]) {
      const file = event.dataTransfer.files[0];
      set_image_for_upload(file);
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
      <form onSubmit={handleSubmit}>
        <AwaitingChild isLoading={isLoading}>
          <div className={`mt-1 ${(tempAnswer || answer) && "hidden"}`}>
            <div className="flex items-center justify-center w-full">
              <label
                htmlFor={questionid}
                className={`flex flex-col items-center justify-center w-full h-34 border-2 border-secondary border-dashed rounded-lg bg-gray-50 hover:bg-gray-100 ${
                  iseditable
                    ? "cursor-pointer"
                    : "cursor-not-allowed opacity-60"
                }`}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
              >
                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                  <svg
                    className="w-8 h-8 mb-4 text-secondary"
                    aria-hidden="true"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 20 16"
                  >
                    <path
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M13 13h3a3 3 0 0 0 0-6h-.025A5.56 5.56 0 0 0 16 6.5 5.5 5.5 0 0 0 5.207 5.021C5.137 5.017 5.071 5 5 5a4 4 0 0 0 0 8h2.167M10 15V6m0 0L8 8m2-2 2 2"
                    />
                  </svg>
                  <p className="mb-2 text-sm text-secondary text-center">
                    <span className="font-semibold">Zum Uploaden klicken</span>{" "}
                    oder per Drag and Drop
                  </p>
                  <p className="text-xs text-secondary">
                    PNG, JPG oder JPEG (MAX. {maxfilesizeinmb}MB)
                  </p>
                </div>
                <input
                  type="file"
                  disabled={!iseditable}
                  aria-disabled={!iseditable}
                  id={questionid}
                  name={questionid}
                  accept={validImgTypes.join(", ")}
                  required={mandatory && uploadedFile == null}
                  className="hidden"
                  onChange={(event) => handleUploadChange(event)}
                />
              </label>
            </div>
          </div>
          <div
            className={`mt-4 flex flex-col gap-y-2 max-w-xs max-h-96 ${
              !(tempAnswer || answer) && "hidden"
            }`}
          >
            {iseditable && (
              <button
                type="button"
                className="self-end text-red-600 mb-1 cursor-pointer"
                onClick={handleDeleteOnClick}
              >
                Löschen
              </button>
            )}
            {tempAnswer || answer ? (
              <Image
                alt="Preview"
                src={tempAnswer || answer}
                className="self-center max-w-xs max-h-96"
                id="imagePreview"
                width={100}
                height={100}
              />
            ) : null}
            {answer ? (
              <a
                className="self-end mb-1 cursor-pointer"
                href={answer}
                target="_blank"
              >
                Öffnen
              </a>
            ) : null}
            {!wasUploaded ? (
              <>
                <div className="italic">
                  Hinweis: Der Upload des ausgewählten Bildes muss noch
                  bestätigt werden!
                </div>
                <SubmitButton text={"Bild hochladen"} expanded={false} />
              </>
            ) : (
              <div className="text-green-600">
                Der Upload des Bildes war erfolgreich!
              </div>
            )}
          </div>
        </AwaitingChild>
      </form>
    </QuestionTypes>
  );
};

export default ImageUploadQuestionType;
