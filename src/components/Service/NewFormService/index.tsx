"use client";
import React, { useEffect, useRef, useState } from "react";
import "./style.scss";
import ToggleSwitch from "./ToggleSwitch";
import AssistantList from "./AssistantCheckboxes";
import ServiceOptions from "./ServiceOptions";
import {
  FormikProvider,
  Field,
  Form,
  ErrorMessage,
  useFormik,
  FieldArray,
  FormikValues,
} from "formik";
import * as Yup from "yup";
import { toast } from "react-toastify";
import { getCategories } from "@/services/categories.service";
import { CATEGORYESHOW } from "@/types/CategoryEdit";
import { getAssistants } from "@/services/assistants.service";
import { AiFillPlusCircle } from "react-icons/ai";
import useColorMode from "@/hooks/useColorMode";
import { Assistant } from "@/types/assistant";
import { useParams, useRouter } from "next/navigation";
import {
  getService,
  addService,
  updateService,
} from "@/services/service.service";
import "react-toastify/dist/ReactToastify.css";
import { ServiceLocationType, serviceType } from "@/types/service";
import { getLocations } from "@/services/location.service";
import SubServices from "./SubServices";
import { apiErrorMessage } from "@/lib/http";

const cleanPrice = (value: any) =>
  typeof value === "string" ? value.replace(/[$,\s]/g, "") : value;

const ServiceSingleNew = () => {
  const [categoryData, setCategoryData] = useState<CATEGORYESHOW[]>([]);
  const [assistantData, setAssistantData] = useState([]);
  const [locations, setLocations] = useState([]);
  const router = useRouter();
  const [service, setService] = useState<serviceType>();
  const { id } = useParams<{ id: string }>();
  const [colorMode, setColorMode] = useColorMode();

  const optionPriceType = [{ value: "1", label: "Fixed" }];
  const optionTime = [
    { value: "5", label: "5 min" },
    { value: "10", label: "10 min" },
    { value: "15", label: "15 min" },
    { value: "20", label: "20 min" },
    { value: "25", label: "25 min" },
    { value: "30", label: "30 min" },
    { value: "35", label: "35 min" },
    { value: "40", label: "40 min" },
    { value: "45", label: "45 min" },
    { value: "50", label: "50 min" },
    { value: "55", label: "55 min" },
    { value: "60", label: "1 hour" },
    { value: "65", label: "1h 5 min" },
    { value: "70", label: "1h 10 min" },
    { value: "75", label: "1h 15 min" },
    { value: "80", label: "1h 20 min" },
    { value: "85", label: "1h 25 min" },
    { value: "90", label: "1h 30 min" },
    { value: "95", label: "1h 35 min" },
    { value: "100", label: "1h 40 min" },
    { value: "105", label: "1h 45 min" },
    { value: "110", label: "1h 50 min" },
    { value: "115", label: "1h 55 min" },
    { value: "120", label: "2 hours" },
    { value: "125", label: "2h 5 min" },
    { value: "130", label: "2h 10 min" },
    { value: "135", label: "2h 15 min" },
    { value: "140", label: "2h 20 min" },
    { value: "145", label: "2h 25 min" },
    { value: "150", label: "2h 30 min" },
    { value: "155", label: "2h 35 min" },
    { value: "160", label: "2h 40 min" },
    { value: "165", label: "2h 45 min" },
    { value: "170", label: "2h 50 min" },
    { value: "175", label: "2h 55 min" },
    { value: "180", label: "3 hours" },
    { value: "185", label: "3h 5 min" },
    { value: "190", label: "3h 10 min" },
    { value: "195", label: "3h 15 min" },
    { value: "200", label: "3h 20 min" },
    { value: "205", label: "3h 25 min" },
    { value: "210", label: "3h 30 min" },
    { value: "215", label: "3h 35 min" },
    { value: "220", label: "3h 40 min" },
    { value: "225", label: "3h 45 min" },
    { value: "230", label: "3h 50 min" },
    { value: "235", label: "3h 55 min" },
    { value: "240", label: "4 hours" },
    { value: "245", label: "4h 5 min" },
    { value: "250", label: "4h 10 min" },
    { value: "255", label: "4h 15 min" },
    { value: "260", label: "4h 20 min" },
    { value: "265", label: "4h 25 min" },
    { value: "270", label: "4h 30 min" },
    { value: "275", label: "4h 35 min" },
    { value: "280", label: "4h 40 min" },
    { value: "285", label: "4h 45 min" },
    { value: "290", label: "4h 50 min" },
    { value: "295", label: "4h 55 min" },
    { value: "300", label: "5 hours" },
  ];

  useEffect(() => {
    fetchCategories();
    fetchAssistant(1);
    fetchLocations();
    if (id) {
      getService(id).then((result) => {
        setService(result?.data?.data);
      });
    }
  }, []);

  const fetchAssistant = async (page: number) => {
    try {
      const response = await getAssistants();
      setAssistantData(response?.data?.assistants);
    } catch (error) {
      console.error("Error fetching assistant:", error);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await getCategories(1, true);
      setCategoryData(response.data.data);
    } catch (error) {
      console.error("Error fetching categories:", error);
    }
  };

  const fetchLocations = async () => {
    try {
      const response = await getLocations();
      setLocations(response?.data?.data);
    } catch (error) {
      console.error("Error fetching locations:", error);
    }
  };

  const removeFromList = (index: number, values: any, setValues: any) => {
    const updatedServiceOptions = values.serviceOptions.filter(
      (_: any, i: number) => i !== index,
    );
    setValues({ ...values, serviceOptions: updatedServiceOptions });
  };

  const handleRemoveSubService = (
    index: number,
    values: any,
    setValues: any,
  ) => {
    const updateSubService = values.subServices.filter(
      (_: any, i: number) => i !== index,
    );
    setValues({ ...values, subServices: updateSubService });
  };

  const handleAddOption = (values: any, setValues: any) => {
    const newServiceOptions = {
      name: null,
      time: "60",
      price: null,
      price_type: "1",
      serviceOptionAssistants: assistantData?.map((assistant: Assistant) => ({
        assistant_id: assistant?.id || "",
        time: "60",
        price_type: "1",
        price: null,
      })),
    };
    setValues({
      ...values,
      serviceOptions: [...values.serviceOptions, newServiceOptions],
    });
  };

  const handleToogleSwitch = () => {
    formik.setFieldValue("is_booking_online", !formik.values.is_booking_online);
  };

  const handleToogleSwitchTurn = () => {
    formik.setFieldValue("is_turn", !formik.values.is_turn);
  };

  const CreatedServiceSchema = Yup.object().shape({
    name: Yup.string()
      .min(2, "Service name must be at least 2 characters")
      .max(255, "Service name is too long")
      .required("Service name is required"),
    service_category_id: Yup.string().required("Category is required"),
    serviceOptions: Yup.array().of(
      Yup.object().shape({
        price: Yup.number()
          .transform((_, original) => {
            const price = cleanPrice(original);
            return price === "" || price == null ? undefined : Number(price);
          })
          .typeError("Price must be a number, for example 45")
          .moreThan(0, "Price must be greater than 0")
          .required("Price is required"),
      }),
    ),
    subServices: Yup.array().of(
      Yup.object().shape({
        price: Yup.number().required("Sub service price is required"),
        name: Yup.string().required("Sub service name is required"),
        time: Yup.number().required("Sub service time is required"),
      }),
    ),
    serviceLocations: Yup.array()
      .min(1, "Please select at least one location")
      .required("This field is required"),
  });

  const formik = useFormik({
    initialValues: {
      name: service?.name || null,
      description: service?.discription || null,
      service_category_id: service?.category?.id || null,
      is_booking_online: service ? service.is_booking_online == 1 : true,
      is_turn: service?.is_turn == 1 ? true : false || false,
      assistantServices:
        service?.assistantServices?.map((assistant: any) => assistant?.id) ||
        assistantData?.map((assistant: Assistant) => assistant?.id),
      serviceOptions: service?.serviceOptions
        .filter((option) => option.parent_id === null)
        .map((option) => ({
          ...option,
          serviceOptionAssistants: assistantData.map((assistant: Assistant) => {
            const existingAssistant = option.serviceOptionAssistants?.find(
              (optAssistant: any) => optAssistant.assistant_id === assistant.id,
            );
            return {
              assistant_id: assistant.id,
              time: existingAssistant?.time || "60",
              price_type: existingAssistant?.price_type || "1",
              price: existingAssistant?.price || null,
              parent_id: existingAssistant?.parent_id || null,
            };
          }),
        })) || [
        {
          id: null,
          name: null,
          time: "60",
          price: null,
          price_type: optionPriceType[0].value,
          serviceOptionAssistants: assistantData?.map(
            (assistant: Assistant) => ({
              assistant_id: assistant?.id || null,
              time: "60",
              price_type: "1",
              price: null,
            }),
          ),
        },
      ],
      serviceLocations:
        service?.serviceLocations?.map(
          (location: ServiceLocationType) => location.location_id,
        ) || [],
    },
    validationSchema: CreatedServiceSchema,
    onSubmit: async (formValues) => {
      const values = {
        ...formValues,
        serviceOptions: formValues.serviceOptions.map((option: any) => ({
          ...option,
          price: cleanPrice(option.price),
          serviceOptionAssistants: option.serviceOptionAssistants?.map(
            (item: any) => ({ ...item, price: cleanPrice(item.price) }),
          ),
        })),
      };
      try {
        if (id) {
          const response = await updateService(id, values);
          // if (!response.statusText) {
          //   throw new Error("Network response was not ok");
          // }
        } else {
          const response = await addService(values);
          // if (!response.statusText) {
          //   throw new Error("Network response was not ok");
          // }
        }
        toast.success("Form submitted successfully!");
        router.push("/services/list");
      } catch (error) {
        console.error("Error submitting form:", error);
        toast.error(
          apiErrorMessage(error, "The service could not be saved. Please try again."),
        );
      }
    },
    enableReinitialize: true,
  });

  // Nút lưu nằm cuối form dài: đưa người dùng tới ô sai đầu tiên, nếu không sẽ tưởng nút bị hỏng
  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!formik.submitCount || formik.isSubmitting || formik.isValid) return;
    toast.error("Please check the fields marked in red.", {
      toastId: "service-form",
    });
    formRef.current
      ?.querySelector(".form-error")
      ?.scrollIntoView({ block: "center" });
  }, [formik.submitCount, formik.isSubmitting]);

  return (
    <div ref={formRef} className="grid grid-cols-1 gap-12">
      <div className="flex flex-col gap-9">
        <div className="rounded-sm border border-stroke bg-white shadow-default dark:border-strokedark dark:bg-boxdark">
          <div className="border-b border-stroke px-6.5 py-4 dark:border-strokedark">
            <h3 className="font-medium text-black dark:text-white">
              {id ? "Update service" : "Service New"}
            </h3>
          </div>
          <FormikProvider value={formik}>
            <Form onSubmit={formik.handleSubmit}>
              <div className="border-basic-info p-6.5">
                <label className="mb-3 block text-sm font-medium text-black dark:text-white">
                  <b>Basic Info</b>
                </label>
                <div className="mb-4.5 flex flex-col gap-6 xl:flex-row">
                  <div className="w-full xl:w-1/2">
                    <label className="mb-3 block text-sm font-medium text-black dark:text-white">
                      Service Name
                    </label>
                    <Field
                      type="text"
                      placeholder="Name"
                      name="name"
                      className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-1.5 text-black outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:border-form-strokedark dark:bg-form-input dark:text-white dark:focus:border-primary"
                    />
                    <ErrorMessage
                      name="name"
                      component="div"
                      className="form-error text-red"
                    />
                  </div>
                  <div className="w-full xl:w-1/2">
                    <label className="mb-3 block text-sm font-medium text-black dark:text-white">
                      Category <span className="text-meta-1">*</span>
                    </label>
                    <Field
                      as="select"
                      className="rounded border-[1.5px] border-stroke border-stroke"
                      name="service_category_id"
                    >
                      <option></option>
                      {categoryData.map((item, index) => (
                        <option key={index} value={item?.id}>
                          {item?.name}
                        </option>
                      ))}
                    </Field>
                    <ErrorMessage
                      name="service_category_id"
                      component="div"
                      className="form-error text-red"
                    />
                  </div>
                </div>
                <div className="mb-4.5 flex flex-col gap-6 xl:flex-row">
                  <div className="w-full">
                    <Field
                      as="textarea"
                      placeholder="Description"
                      name="description"
                      className="w-full rounded border-[1.5px] border-stroke bg-transparent px-5 py-3 text-black outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:border-form-strokedark dark:bg-form-input dark:text-white dark:focus:border-primary"
                    />
                  </div>
                </div>
              </div>
              <div className="border-toggle p-6.5">
                <label className="mb-3 block text-sm font-medium text-black dark:text-white">
                  <b>Online Booking</b>
                  <p>
                    Enable online bookings, choose who the service is available
                    for and add a short description.
                  </p>
                </label>
                <ToggleSwitch
                  name="is_booking_online"
                  value={formik.values.is_booking_online}
                  handleChange={handleToogleSwitch}
                />
              </div>
              <div className="border-toggle p-6.5">
                <label className="mb-3 block text-sm font-medium text-black dark:text-white">
                  <b>Is Turn</b>
                  <p>Enable turn-based booking for this service.</p>
                </label>
                <ToggleSwitch
                  name="is_turn"
                  value={formik.values.is_turn}
                  handleChange={handleToogleSwitchTurn}
                />
              </div>
              <div className="border-assistant p-6.5">
                <label className="mb-3 block text-sm font-medium text-black dark:text-white">
                  <b>Assistant</b>
                </label>
                <AssistantList assistantData={assistantData} />
              </div>
              <div className="border-assistant p-6.5">
                <label className="mb-3 block text-sm font-medium text-black dark:text-white">
                  <b>Locations</b>
                </label>
                <FieldArray name="serviceLocations">
                  {({
                    push,
                    remove,
                    form: { values },
                  }: {
                    push: (value: any) => void;
                    remove: (index: number) => void;
                    form: FormikValues;
                  }) => (
                    <>
                      <div className="mb-4.5 flex flex-wrap	gap-6 xl:flex-row">
                        {locations.map((location: any, index: number) => {
                          const isChecked = values.serviceLocations.includes(
                            location.id,
                          );
                          return (
                            <div
                              key={index}
                              className="border-gray-1 w-1/3 rounded border p-3 xl:w-1/3"
                            >
                              <label className="checkbox-container">
                                {location?.location_name}
                                <Field
                                  name="serviceLocations"
                                  type="checkbox"
                                  value={location.id}
                                  checked={isChecked}
                                  onChange={(e: any) => {
                                    if (e.target.checked) {
                                      push(location.id);
                                    } else {
                                      const idx =
                                        values.serviceLocations.indexOf(
                                          location.id,
                                        );
                                      if (idx >= 0) remove(idx);
                                    }
                                  }}
                                />
                                <span className="checkmark"></span>
                              </label>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </FieldArray>
                <ErrorMessage
                  name="serviceLocations"
                  component="div"
                  className="form-error text-red"
                />
              </div>
              <div className="border-assistant p-6.5">
                <label className="mb-3 block text-sm font-medium text-black dark:text-white">
                  <div className="flex flex-col">
                    <b>Pricing and Time</b>
                    <span>
                      Add the pricing options and Time of the service.
                    </span>
                  </div>
                </label>
                <ServiceOptions
                  assistants={assistantData}
                  formik={formik}
                  optionTime={optionTime}
                  optionPriceType={optionPriceType}
                  removeFromList={removeFromList}
                  listAssistants={formik.values.assistantServices}
                />
                <button
                  className="flex items-center text-sm font-medium text-blue-500 dark:text-blue-500"
                  type="button"
                  onClick={() =>
                    handleAddOption(formik.values, formik.setValues)
                  }
                >
                  Add pricing option
                  <AiFillPlusCircle />
                </button>
              </div>
              {/* sub service */}

              <div className="flex justify-center p-6.5">
                <button
                  type="button"
                  onClick={router.back}
                  className="mr-10 inline-flex items-center justify-center rounded-md bg-black px-10 py-2 text-center font-medium text-white hover:bg-opacity-90 lg:px-8 xl:px-10"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center rounded-md bg-primary px-10 py-2 text-center font-medium text-white hover:bg-opacity-90 lg:px-8 xl:px-10"
                >
                  {id ? "Update" : "Created"}
                </button>
              </div>
            </Form>
          </FormikProvider>
        </div>
      </div>
    </div>
  );
};

export default ServiceSingleNew;
